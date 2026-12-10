import type { ClickHouseSettings, QueryParams } from '@clickhouse/client'
import type { ClickHouseSettings as WebClickHouseSettings } from '@clickhouse/client-web'

export type ClickHouseConfig = {
  id: number
  host: string
  user: string
  password: string
  customName?: string
  /**
   * Optional default database for unqualified table names (e.g. `FROM events`
   * resolves to `<database>.events`). When set, the connection pool keys a
   * separate client per database. Omitted for normal queries — the server's
   * own default database applies.
   */
  database?: string
}

/**
 * Settings accepted by BOTH ClickHouse clients. The node and web packages each
 * declare their own nominal `SettingsMap` class (private members), so a
 * settings object typed with one is not assignable to the other; their
 * intersection is assignable to both.
 */
export type SharedClickHouseSettings = ClickHouseSettings &
  WebClickHouseSettings

/** @deprecated Reserved for future use */
type _QuerySettings = QueryParams['clickhouse_settings'] &
  Partial<{
    // @since 24.4
    query_cache_system_table_handling: 'throw' | 'save' | 'ignore'
    query_cache_nondeterministic_function_handling: 'throw' | 'save' | 'ignore'
  }>

export type FetchDataErrorType =
  | 'table_not_found'
  | 'column_not_found'
  | 'validation_error'
  | 'query_error'
  | 'network_error'
  | 'permission_error'
  | 'ssl_error'
  | 'timeout_error'

export interface FetchDataError {
  readonly type: FetchDataErrorType
  readonly message: string
  readonly details?: {
    readonly missingTables?: readonly string[]
    readonly missingColumns?: readonly string[]
    readonly queryId?: string
    readonly originalError?: Error
    readonly host?: string
    readonly httpStatusCode?: number
  }
}

export interface FetchDataResult<T> {
  readonly data: T | null
  readonly metadata: Record<string, string | number>
  readonly error?: FetchDataError
}
