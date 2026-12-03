/**
 * #2172 — cloud demo-hiding invariant, enforced server-side.
 *
 * User-connection hosts always use NEGATIVE ids (`DB_CONNECTION_HOST_ID_START
 * = -1000`, browser ids count down from -1); env/demo hosts use `0, 1, 2, …`.
 * So a non-negative hostId from an authenticated cloud principal can only be
 * the hidden demo/env host and must be rejected. OSS and anonymous cloud are
 * unaffected — both legitimately use hostId=0.
 */
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

let clerkAuthProvider = true
let signedIn = false

import * as realProvider from '@/lib/auth/provider'

// Copy the real exports before mocking: the namespace object is live, so
// spreading it inside the factory can read the mock itself. Only
// isClerkAuthProvider is overridden; other files sharing this process keep
// every real export (isAuthProviderConfigError, parseAuthProvider, ...).
const realProviderExports = { ...realProvider }
const realClerkServer = {
  ...(await import('@clerk/tanstack-react-start/server')),
}

mock.module('@/lib/auth/provider', () => ({
  ...realProviderExports,
  isClerkAuthProvider: () => clerkAuthProvider,
}))

mock.module('@clerk/tanstack-react-start/server', () => ({
  ...realClerkServer,
  auth: async () => (signedIn ? { userId: 'user_123' } : { userId: null }),
}))

afterAll(() => {
  mock.module('@/lib/auth/provider', () => ({ ...realProviderExports }))
  mock.module('@clerk/tanstack-react-start/server', () => ({
    ...realClerkServer,
  }))
})

process.env.CHM_API_KEY_SECRET = 'unit-test-api-key-secret-at-least-32-chars'
const { issueApiKey } = await import('@chm/mcp-server/auth')

const { isDemoHostBlockedForRequest, isSignedInServer } = await import(
  './reject-demo-host'
)

const CLOUD: Record<string, string | undefined> = { CHM_CLOUD_MODE: 'true' }
const OSS: Record<string, string | undefined> = { CHM_CLOUD_MODE: 'false' }

describe('isSignedInServer', () => {
  beforeEach(() => {
    clerkAuthProvider = true
    signedIn = false
  })

  test('false when Clerk is not the configured auth provider', async () => {
    clerkAuthProvider = false
    signedIn = true
    expect(await isSignedInServer()).toBe(false)
  })

  test('false when Clerk has no session', async () => {
    signedIn = false
    expect(await isSignedInServer()).toBe(false)
  })

  test('true when Clerk has an authenticated session', async () => {
    signedIn = true
    expect(await isSignedInServer()).toBe(true)
  })
})

describe('isDemoHostBlockedForRequest', () => {
  beforeEach(() => {
    clerkAuthProvider = true
    signedIn = false
  })

  test('OSS (cloudMode=false): non-negative hostId is never blocked', async () => {
    signedIn = true
    expect(await isDemoHostBlockedForRequest(0, OSS)).toBe(false)
    expect(await isDemoHostBlockedForRequest(2, OSS)).toBe(false)
  })

  test('anonymous cloud: non-negative hostId is never blocked', async () => {
    signedIn = false
    expect(await isDemoHostBlockedForRequest(0, CLOUD)).toBe(false)
  })

  test('authenticated cloud + hostId=0 (demo): blocked', async () => {
    signedIn = true
    expect(await isDemoHostBlockedForRequest(0, CLOUD)).toBe(true)
  })

  test('authenticated cloud + any non-negative env hostId: blocked', async () => {
    signedIn = true
    expect(await isDemoHostBlockedForRequest(3, CLOUD)).toBe(true)
  })

  test('authenticated cloud + negative hostId (own connection): allowed', async () => {
    signedIn = true
    expect(await isDemoHostBlockedForRequest(-1, CLOUD)).toBe(false)
    expect(await isDemoHostBlockedForRequest(-1000, CLOUD)).toBe(false)
  })
})

describe('isDemoHostBlockedForRequest with a chm_ API key', () => {
  const bearer = async (token?: string) =>
    new Request('http://x/api/v1/actions', {
      headers: {
        authorization: `Bearer ${token ?? (await issueApiKey('user_123'))}`,
      },
    })

  beforeEach(() => {
    clerkAuthProvider = true
    signedIn = false
  })

  test('cloud + valid key (no session) + hostId=0: blocked', async () => {
    expect(await isDemoHostBlockedForRequest(0, CLOUD, await bearer())).toBe(
      true
    )
  })

  test('cloud + valid key but no request passed (read paths): ignored', async () => {
    // The 2-arg call has no request, so an API key is never counted as a
    // session: CLI/API-key users keep their demo reads.
    expect(await isDemoHostBlockedForRequest(0, CLOUD)).toBe(false)
  })

  test('cloud + valid key + negative hostId: allowed', async () => {
    expect(await isDemoHostBlockedForRequest(-1, CLOUD, await bearer())).toBe(
      false
    )
  })

  test('cloud + invalid key: not treated as signed in', async () => {
    const req = await bearer('chm_bogus.payload')
    expect(await isDemoHostBlockedForRequest(0, CLOUD, req)).toBe(false)
  })

  test('cloud + no credentials: unchanged (anonymous demo access)', async () => {
    const req = new Request('http://x/api/v1/actions')
    expect(await isDemoHostBlockedForRequest(0, CLOUD, req)).toBe(false)
  })

  test('OSS + valid key: never blocked', async () => {
    expect(await isDemoHostBlockedForRequest(0, OSS, await bearer())).toBe(
      false
    )
  })
})
