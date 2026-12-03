import type { BrowserConnection } from '@/lib/types/browser-connection'

export type ConnectionFormData = Pick<
  BrowserConnection,
  | 'name'
  | 'host'
  | 'user'
  | 'password'
  | 'engine'
  | 'port'
  | 'database'
  | 'sslmode'
  | 'peerdbApiUrl'
  | 'peerdbAuthScheme'
  | 'peerdbAuthSecret'
>

export type PeerdbAuthUi = 'none' | 'basic' | 'bearer'

export const POSTGRES_SSLMODES = ['require', 'disable', 'verify-full'] as const

export interface TestStatus {
  state: 'idle' | 'loading' | 'success' | 'error'
  message?: string
}

export function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function sameHost(a: string, b: string): boolean {
  const clean = (v: string) => v.trim().replace(/\/+$/, '')
  return clean(a) === clean(b)
}

/**
 * Editing a ClickHouse connection: a new host needs the password typed again,
 * because the server does not hand the stored one back.
 */
export function hostChangeNeedsPassword(
  data: ConnectionFormData,
  initialHost: string | undefined,
  isPostgres: boolean
): boolean {
  if (isPostgres || !initialHost) return false
  return !sameHost(data.host ?? '', initialHost) && data.password.length === 0
}

export function isFormValid(
  data: ConnectionFormData,
  isPostgres: boolean,
  initialHost?: string
): boolean {
  if (hostChangeNeedsPassword(data, initialHost, isPostgres)) return false
  const base = data.name.trim().length > 0 && data.user.trim().length > 0
  if (isPostgres) {
    // Postgres uses a bare hostname (not a URL) plus a required database.
    return (
      base &&
      (data.host ?? '').trim().length > 0 &&
      (data.database ?? '').trim().length > 0
    )
  }
  return base && isValidUrl((data.host ?? '').trim())
}
