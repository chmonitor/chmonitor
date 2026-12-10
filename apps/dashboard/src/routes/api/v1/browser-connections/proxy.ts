/**
 * Browser Connection Proxy endpoint
 * POST /api/v1/browser-connections/proxy
 *
 * Executes a ClickHouse query using browser-provided connection credentials.
 * Returns results in the same shape as /api/v1/data.
 * Credentials are provided in the request body and never logged.
 *
 * - Per-route auth (authorizeFeatureRequest) is not used; centralized in middleware (#1397).
 * - @/lib/api/error-handler and @/lib/api/shared/response-builder both exist in
 *   this app and are imported directly.
 */

import { createFileRoute } from '@tanstack/react-router'
import type { DataFormat } from '@clickhouse/client'
import { createClient } from '@clickhouse/client-web'

import { withQueryAttribution } from '@chm/clickhouse-client/attribution'
import { error as logError } from '@chm/logger'
import { validateSqlQuery } from '@chm/sql-builder'
import { createValidationError } from '@/lib/api/error-handler'
import { sanitizeClickHouseError } from '@/lib/api/error-handler/sanitize-error'
import {
  createErrorResponse,
  createSuccessResponse,
} from '@/lib/api/shared/response-builder'
import { ApiErrorType } from '@/lib/api/types'
import {
  hasValidChmApiKey,
  isAuthenticatedRequest,
  jsonError,
} from '@/lib/auth/api-guard'
import { isClerkAuthProvider } from '@/lib/auth/provider'
import {
  createHostValidationFetch,
  validateHostUrl,
} from '@/lib/browser-connections/host-url'
import { isCloudModeServer } from '@/lib/cloud/cloud-mode'
import { resolveProxyCredentials } from '@/lib/connection-query/resolve-credentials'
import { resolveUserId } from '@/lib/conversation-store/auth'

const ROUTE_CONTEXT = {
  route: '/api/v1/browser-connections/proxy',
  method: 'POST',
} as const

interface ProxyConnection {
  host: string
  user: string
  password: string
}

interface ProxyRequest {
  connection?: ProxyConnection
  sessionToken?: string
  query: string
  query_params?: Record<string, string | number | boolean>
  format?: string
}

/**
 * The user a session token must belong to, or null when this request has no
 * per-user identity to check against.
 *
 * In cloud mode (where this route already requires sign-in) a token resolved
 * for a signed-in Clerk user must have been minted by that same user, so a
 * leaked token is useless to anyone else. Self-hosted keeps the anonymous
 * flow, and a `chm_` API-key caller (or a non-Clerk provider) has no Clerk
 * user id, so both keep the previous unowned behaviour.
 */
async function resolveSessionOwner(request: Request): Promise<string | null> {
  if (!isCloudModeServer()) return null
  if (!isClerkAuthProvider()) return null
  if (await hasValidChmApiKey(request)) return null
  return (await resolveUserId(request)) || null
}

async function handlePost(request: Request): Promise<Response> {
  // Cloud only: self-hosted visitors keep using browser connections anonymously.
  if (isCloudModeServer() && !(await isAuthenticatedRequest(request))) {
    return jsonError('Authentication required', 401)
  }

  let body: Partial<ProxyRequest>
  try {
    body = (await request.json()) as Partial<ProxyRequest>
  } catch {
    return createValidationError(
      'Request body must be valid JSON',
      ROUTE_CONTEXT
    )
  }

  const {
    connection,
    sessionToken,
    query,
    query_params,
    format = 'JSONEachRow',
  } = body

  const resolved = await resolveProxyCredentials(
    { connection, sessionToken },
    await resolveSessionOwner(request)
  )

  if (!resolved) {
    return createValidationError(
      'Missing required field: connection or sessionToken',
      ROUTE_CONTEXT
    )
  }

  const { host, user, password } = resolved

  if (!host || typeof host !== 'string') {
    return createValidationError(
      'Missing required field: connection.host',
      ROUTE_CONTEXT
    )
  }
  if (!user || typeof user !== 'string') {
    return createValidationError(
      'Missing required field: connection.user',
      ROUTE_CONTEXT
    )
  }
  if (typeof password !== 'string') {
    return createValidationError(
      'Missing required field: connection.password',
      ROUTE_CONTEXT
    )
  }
  if (!query || typeof query !== 'string') {
    return createValidationError('Missing required field: query', ROUTE_CONTEXT)
  }

  // SECURITY: Validate SQL query to prevent injection attacks
  try {
    validateSqlQuery(query)
  } catch (validationErr) {
    return createValidationError(
      validationErr instanceof Error
        ? validationErr.message
        : 'SQL validation failed',
      ROUTE_CONTEXT
    )
  }

  // Validate host URL and block SSRF targets
  const ssrfError = await validateHostUrl(host)
  if (ssrfError) {
    return createValidationError(ssrfError, ROUTE_CONTEXT)
  }

  const start = Date.now()

  try {
    const client = withQueryAttribution(
      createClient({
        host,
        username: user,
        password,
        fetch: createHostValidationFetch(),
      }),
      null
    )

    const result = await client.query({
      query,
      query_params,
      format: format as DataFormat,
      // SECURITY: Enforce readonly mode to prevent DML/DDL even if SQL
      // validation is bypassed — defense-in-depth, matching /api/v1/data.
      clickhouse_settings: {
        readonly: '1',
      },
    })

    const rows = await result.json<unknown[]>()
    const duration = Date.now() - start
    const rowCount = Array.isArray(rows) ? rows.length : 0

    return createSuccessResponse(rows, {
      duration,
      rows: rowCount,
      queryId: result.query_id,
    })
  } catch (err) {
    logError('[POST /api/v1/browser-connections/proxy] Query failed', err)
    const rawMessage =
      err instanceof Error ? err.message : 'Query execution failed'
    return createErrorResponse(
      {
        type: ApiErrorType.QueryError,
        message: sanitizeClickHouseError(rawMessage),
        details: { timestamp: new Date().toISOString() },
      },
      500,
      ROUTE_CONTEXT
    )
  }
}

export const Route = createFileRoute('/api/v1/browser-connections/proxy')({
  server: {
    handlers: {
      POST: async ({ request }) => handlePost(request),
    },
  },
})

// Exported for unit tests only.
export { handlePost as __handlePostForTests }
