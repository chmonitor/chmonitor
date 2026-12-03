import type { QueryConfigLike } from '@chm/sql-builder'
import type { ClickHouseConfig, FetchDataResult } from './types'

import {
  dropUnsupportedSessionTimezone,
  getClickHouseVersion,
  selectVersionedSqlForHost,
} from '../clickhouse-version'
import { validateTableExistence } from '../table-validator'
import { getClickHouseConfigs } from './clickhouse-config'
import { debug, error, warn } from '@chm/logger'

type ErrorHalf = Pick<FetchDataResult<never>, 'metadata' | 'error'>

type HostResolution =
  | { ok: true; clientConfig: ClickHouseConfig }
  | { ok: false; failure: ErrorHalf }

/**
 * Validate `hostId` and resolve it to a configured ClickHouse host.
 *
 * Throws (rather than returning a failure) for a non-numeric `hostId`, matching
 * the original behaviour of both entrypoints.
 */
export function resolveHostConfig(
  hostId: number | string,
  {
    label,
    extraNoConfigLogs = [],
  }: { label: string; extraNoConfigLogs?: string[] }
): HostResolution & { currentHostId: number } {
  const currentHostId = Number(hostId)
  if (Number.isNaN(currentHostId)) {
    throw new Error(`Invalid hostId: ${hostId}. Must be a valid number.`)
  }

  const configs = getClickHouseConfigs()

  if (configs.length === 0) {
    const errorMessage =
      'No ClickHouse hosts configured. Please set CLICKHOUSE_HOST environment variable.\n' +
      'Example: CLICKHOUSE_HOST=http://localhost:8123\n' +
      'See console logs for more details.'

    error(`${label} No ClickHouse configurations available!`)
    for (const line of extraNoConfigLogs) {
      error(line)
    }

    return {
      ok: false,
      currentHostId,
      failure: unknownHostFailure(errorMessage),
    }
  }

  const clientConfig = configs[currentHostId]

  if (!clientConfig) {
    const availableHosts = configs.map((c) => c.id).join(', ')
    const errorMessage = `Invalid hostId: ${currentHostId}. Available hosts: ${availableHosts} (total: ${configs.length})`

    error(label, errorMessage)

    return {
      ok: false,
      currentHostId,
      failure: unknownHostFailure(errorMessage),
    }
  }

  return { ok: true, currentHostId, clientConfig }
}

function unknownHostFailure(errorMessage: string): ErrorHalf {
  return {
    metadata: {
      queryId: '',
      duration: 0,
      rows: 0,
      host: 'unknown',
    },
    error: {
      type: 'validation_error',
      message: errorMessage,
      details: {
        originalError: new Error(errorMessage),
        host: 'unknown',
      },
    },
  }
}

/**
 * Run the optional-table existence check for a queryConfig marked `optional`.
 * Returns the error half of the result when the query must be skipped, or
 * `null` when it should proceed (including when no check applies).
 *
 * `classifyProbeFailure` reproduces `fetchData`'s #2505 behaviour: a probe
 * failure (network/timeout/auth) means table existence is unknown, not
 * confirmed missing, so it is reported as a network error.
 */
export async function checkOptionalTables({
  queryConfig,
  currentHostId,
  host,
  classifyProbeFailure,
}: {
  queryConfig: QueryConfigLike | undefined
  currentHostId: number
  host: string
  classifyProbeFailure: boolean
}): Promise<ErrorHalf | null> {
  if (!queryConfig?.optional) return null

  const validation = await validateTableExistence(queryConfig, currentHostId)
  if (validation.shouldProceed) return null

  const missingTables = validation.missingTables
  const missingColumns = validation.missingColumns ?? []
  const isProbeFailure =
    classifyProbeFailure && validation.reason === 'probe_failed'
  const isMissingColumn = validation.reason === 'column_missing'
  const errorMessage =
    validation.error ||
    (isMissingColumn
      ? `Missing required columns: ${missingColumns.join(', ')}`
      : `Missing required tables: ${missingTables.join(', ')}`)

  if (isProbeFailure) {
    warn(
      `Skipping query "${queryConfig.name}" — could not verify table availability:`,
      errorMessage
    )
  } else if (isMissingColumn) {
    warn(
      `Skipping query "${queryConfig.name}" due to missing columns:`,
      missingColumns
    )
  } else {
    warn(
      `Skipping query "${queryConfig.name}" due to missing tables:`,
      missingTables
    )
  }

  return {
    metadata: {
      queryId: '',
      duration: 0,
      rows: 0,
      host,
    },
    error: {
      type: isProbeFailure
        ? 'network_error'
        : isMissingColumn
          ? 'column_not_found'
          : 'table_not_found',
      message: errorMessage,
      details: {
        missingTables,
        missingColumns,
        host,
      },
    },
  }
}

/**
 * Pick the version-appropriate SQL for a queryConfig. The ClickHouse version is
 * only fetched when a queryConfig is supplied, preventing infinite recursion
 * (getClickHouseVersion itself calls fetchData without a queryConfig).
 */
export async function resolveEffectiveQuery({
  query,
  queryConfig,
  currentHostId,
}: {
  query: string
  queryConfig: QueryConfigLike | undefined
  currentHostId: number
}): Promise<{
  effectiveQuery: string
  clickhouseVersion: Awaited<ReturnType<typeof getClickHouseVersion>>
}> {
  let effectiveQuery = query
  let clickhouseVersion: Awaited<ReturnType<typeof getClickHouseVersion>> = null

  if (queryConfig) {
    clickhouseVersion = await getClickHouseVersion(currentHostId)

    if (Array.isArray(queryConfig.sql)) {
      effectiveQuery = await selectVersionedSqlForHost(
        queryConfig.sql,
        clickhouseVersion,
        currentHostId
      )

      debug(
        `[fetchData] Version selection for ${queryConfig.name}: ` +
          `detected=${clickhouseVersion?.raw ?? 'null'}, ` +
          `selected=${effectiveQuery.substring(0, 60).replace(/\s+/g, ' ')}...`
      )
    } else if (typeof queryConfig.sql === 'string') {
      effectiveQuery = queryConfig.sql
    }
  }

  return { effectiveQuery, clickhouseVersion }
}

/**
 * Remove `session_timezone` when the host's ClickHouse version rejects it
 * (see `dropUnsupportedSessionTimezone`). Looks the version up only when the
 * setting is present; the lookup is cached per host.
 */
export async function gateSessionTimezone<
  T extends { session_timezone?: string } | undefined,
>(settings: T, currentHostId: number): Promise<T> {
  if (!settings?.session_timezone) return settings
  return dropUnsupportedSessionTimezone(
    settings,
    await getClickHouseVersion(currentHostId)
  )
}
