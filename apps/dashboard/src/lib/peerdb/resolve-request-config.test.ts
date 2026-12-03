/**
 * A per-connection PeerDB URL is re-validated when it is used, not only when
 * it was saved.
 */
import { beforeEach, describe, expect, mock, test } from 'bun:test'

let creds: Record<string, string> | null = null

mock.module('@/lib/connection-store/auth', () => ({
  resolveConnectionUserId: async () => 'user-1',
}))
mock.module('@/lib/connection-store/resolve-store', () => ({
  resolveConnectionStore: async () => ({ getCredentials: async () => creds }),
}))
mock.module('@/lib/connection-store/server-feature', () => ({
  getUserConnectionsServerConfig: () => ({ dbStorageEnabled: true }),
}))

const { resolvePeerDBRequestConfig } = await import('./resolve-request-config')

const req = () =>
  new Request('http://localhost/api/v1/peerdb/version?connection=c1')

beforeEach(() => {
  delete process.env.CHM_ALLOW_PRIVATE_HOSTS
})

describe('resolvePeerDBRequestConfig — stored URL validation', () => {
  test('rejects a stored URL that points at an internal address', async () => {
    creds = { peerdbApiUrl: 'http://169.254.169.254' }
    expect(await resolvePeerDBRequestConfig(req(), {})).toBeNull()
  })

  test('accepts a stored public URL', async () => {
    creds = { peerdbApiUrl: 'http://93.184.216.34:8113/' }
    const cfg = await resolvePeerDBRequestConfig(req(), {})
    expect(cfg?.baseUrl).toBe('http://93.184.216.34:8113')
  })

  test('env-wide config is not subject to the check', async () => {
    const cfg = await resolvePeerDBRequestConfig(
      new Request('http://localhost/api/v1/peerdb/version'),
      { PEERDB_API_URL: 'http://peerdb.internal:8113' }
    )
    expect(cfg?.baseUrl).toBe('http://peerdb.internal:8113')
  })
})
