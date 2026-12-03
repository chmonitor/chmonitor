/**
 * Explorer dependencies endpoint
 * GET /api/v1/explorer/dependencies?hostId=0&database=default&table=users&direction=upstream|downstream
 * GET /api/v1/explorer/dependencies?hostId=0&database=default&direction=database (all deps in database)
 * GET /api/v1/explorer/dependencies?hostId=0&database=default&table=dict_name&direction=dictionary (dictionary source)
 *
 * Returns dependency information for a table (upstream or downstream) or entire database
 */

import { createFileRoute } from '@tanstack/react-router'

import type { ApiResponse } from '@/lib/api/types'

import { env } from 'cloudflare:workers'
import { fetchData } from '@chm/clickhouse-client'
import { debug, error } from '@chm/logger'
import { getHostIdFromParams, type RouteContext } from '@/lib/api/error-handler'
import { sanitizeDbQueryError } from '@/lib/api/error-handler/sanitize-error'
import { bridgeClickHouseEnv } from '@/lib/api/server-env'
import { getTableQuery } from '@/lib/api/table-registry'
import { ApiErrorType } from '@/lib/api/types'
import { isDemoHostBlockedForRequest } from '@/lib/cloud/reject-demo-host'
import { TABLES_FEATURE_PERMISSION } from '@/lib/feature-permissions/permissions'
import { authorizeFeatureRequest } from '@/lib/feature-permissions/server'

const ROUTE = '/api/v1/explorer/dependencies'

function mapErrorTypeToStatusCode(errorType: ApiErrorType): number {
  const statusMap: Record<ApiErrorType, number> = {
    [ApiErrorType.ValidationError]: 400,
    [ApiErrorType.PermissionError]: 403,
    [ApiErrorType.TableNotFound]: 404,
    [ApiErrorType.ColumnNotFound]: 404,
    [ApiErrorType.NetworkError]: 503,
    [ApiErrorType.QueryError]: 500,
    [ApiErrorType.SslError]: 503,
    [ApiErrorType.TimeoutError]: 504,
  }
  return statusMap[errorType] ?? 500
}

function createSuccessResponse<T>(
  data: T,
  metadata: Record<string, string | number>
): Response {
  const response: ApiResponse<T> = {
    success: true,
    data,
    metadata: {
      queryId: String(metadata.queryId || ''),
      duration: Number(metadata.duration || 0),
      rows: Number(metadata.rows || 0),
      host: String(metadata.host || ''),
    },
  }
  return Response.json(response, {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
    },
  })
}

export const Route = createFileRoute('/api/v1/explorer/dependencies')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const bindings = env as Record<string, string | undefined>
        bridgeClickHouseEnv(bindings)

        const authError = await authorizeFeatureRequest(
          TABLES_FEATURE_PERMISSION,
          request
        )
        if (authError) return authError

        const { searchParams } = new URL(request.url)
        const routeContext: RouteContext = { route: ROUTE, method: 'GET' }

        const hostIdRaw = searchParams.get('hostId')
        if (hostIdRaw === null || hostIdRaw === '') {
          return Response.json(
            {
              success: false,
              error: {
                type: ApiErrorType.ValidationError,
                message: 'Missing required parameter: hostId',
              },
            },
            { status: 400 }
          )
        }
        const hostId = getHostIdFromParams(searchParams, routeContext)

        // Cloud demo-hiding invariant (#2172): user connections always use
        // negative hostIds, so a non-negative id from a signed-in cloud
        // principal can only be the hidden env/demo host. No-op for OSS and
        // anonymous cloud callers (both legitimately use hostId=0).
        const numericHostId =
          typeof hostId === 'number' ? hostId : Number(hostId)
        if (await isDemoHostBlockedForRequest(numericHostId, bindings)) {
          return Response.json({
            success: true,
            data: [],
            metadata: {
              queryId: '',
              duration: 0,
              rows: 0,
              host: String(hostId),
              unavailable: {
                reason: 'demo_hidden',
                message: 'The demo host is hidden for signed-in accounts.',
              },
            },
          })
        }

        const direction = searchParams.get('direction') || 'downstream'

        // Validate required params up front so missing database/table returns
        // 400 (ValidationError) instead of a downstream 500 query_error.
        // Table-scoped directions need both database + table; database-scoped
        // directions need only database.
        const database = searchParams.get('database')
        if (!database) {
          return Response.json(
            {
              success: false,
              error: {
                type: ApiErrorType.ValidationError,
                message: 'Missing required parameter: database',
              },
            },
            { status: 400 }
          )
        }
        const tableScopedDirections = new Set([
          'upstream',
          'downstream',
          'dictionary',
          'table',
        ])
        const needsTable =
          tableScopedDirections.has(direction) ||
          (direction !== 'database' && direction !== 'all')
        if (needsTable && !searchParams.get('table')) {
          return Response.json(
            {
              success: false,
              error: {
                type: ApiErrorType.ValidationError,
                message: 'Missing required parameter: table',
              },
            },
            { status: 400 }
          )
        }

        debug(`[GET ${ROUTE}]`, { hostId, direction })

        const searchParamsObj: Record<string, string> = {}
        searchParams.forEach((value, key) => {
          if (key !== 'hostId' && key !== 'direction')
            searchParamsObj[key] = value
        })

        let configName: string
        switch (direction) {
          case 'upstream':
            configName = 'explorer-dependencies-upstream'
            break
          case 'downstream':
            configName = 'explorer-dependencies-downstream'
            break
          case 'database':
            configName = 'explorer-database-dependencies'
            break
          case 'dictionary':
            configName = 'explorer-dictionary-source'
            break
          case 'all':
            configName = 'explorer-all-dependencies'
            break
          case 'table':
            configName = 'explorer-table-dependencies'
            break
          default:
            configName = 'explorer-dependencies-downstream'
        }

        const queryDef = getTableQuery(configName, {
          hostId,
          searchParams: searchParamsObj,
        })

        if (!queryDef) {
          error(`[GET ${ROUTE}] Failed to build query`)
          return Response.json(
            {
              success: false,
              error: {
                type: ApiErrorType.QueryError,
                message: 'Failed to build query for dependencies',
              },
            },
            { status: 500 }
          )
        }

        const result = await fetchData({
          query: queryDef.query,
          query_params: queryDef.queryParams,
          hostId,
          format: 'JSONEachRow',
        })

        if (result.error) {
          error(`[GET ${ROUTE}] Query error:`, result.error)
          return Response.json(
            {
              success: false,
              error: {
                type: result.error.type,
                message: sanitizeDbQueryError(result.error.message),
                details: result.error.details,
              },
            },
            {
              status: mapErrorTypeToStatusCode(
                result.error.type as ApiErrorType
              ),
            }
          )
        }

        return createSuccessResponse(result.data, result.metadata)
      },
    },
  },
})
