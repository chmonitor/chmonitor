/**
 * The short-lived resolve cache and its use in the connection-session store.
 *
 * The store half uses a minimal in-memory D1 fake injected via
 * mock.module('@chm/platform') (same pattern as lib/audit/logEvent.test.ts),
 * so the real SELECT/DELETE SQL path is exercised without a Workers runtime.
 *
 * These tests encode the invariants a cache here must never break:
 * - a hit must not bypass the owner/fingerprint checks for a different caller
 * - a rejected lookup is never cached
 * - revocation clears the cache
 * - callers never share one mutable payload object
 */

import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  setSystemTime,
  test,
} from 'bun:test'

interface FakeSessionRow {
  token: string
  encrypted_payload: string
  user_id: string | null
  fingerprint: string
  expires_at: number
  created_at: number
}

let rows: FakeSessionRow[] = []
let selectReads = 0

function fakeD1() {
  return {
    prepare(sql: string) {
      return {
        bind(...values: unknown[]) {
          return {
            async first<T>(): Promise<T | null> {
              selectReads++
              const token = values[0] as string
              return (rows.find((row) => row.token === token) ??
                null) as T | null
            },
            async run() {
              if (sql.includes('WHERE token')) {
                rows = rows.filter((row) => row.token !== values[0])
              } else if (sql.includes('WHERE fingerprint')) {
                rows = rows.filter((row) => row.fingerprint !== values[0])
              }
              return { success: true, results: [], meta: {} }
            },
          }
        },
      }
    },
  }
}

mock.module('@chm/platform', () => ({
  getPlatformBindings: () => ({
    getD1Database: () => fakeD1(),
  }),
}))

const { RESOLVE_CACHE_TTL_MS, cachedResolve, clearResolveCache } = await import(
  './resolve-cache'
)
const { resolveConnectionSession, revokeConnectionSessionsForFingerprint } =
  await import('./store')
const { encryptCredentials } = await import('@/lib/connection-store/crypto')

const ENCRYPTION_KEY = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
const CREDENTIALS = {
  host: 'https://clickhouse.example.com:8443',
  user: 'default',
  password: 'secret',
}
const FINGERPRINT = `${CREDENTIALS.host}|${CREDENTIALS.user}`
const PAYLOAD = { credentials: CREDENTIALS, fingerprint: FINGERPRINT }

let originalEncryptionKey: string | undefined

beforeEach(() => {
  originalEncryptionKey = process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
  process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = ENCRYPTION_KEY
  rows = []
  selectReads = 0
  clearResolveCache()
})

afterEach(() => {
  if (originalEncryptionKey === undefined) {
    delete process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY
  } else {
    process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY = originalEncryptionKey
  }
  clearResolveCache()
  setSystemTime()
})

afterAll(() => {
  mock.restore()
})

async function seedSession(token: string, userId: string | null) {
  rows.push({
    token,
    encrypted_payload: await encryptCredentials(CREDENTIALS),
    user_id: userId,
    fingerprint: FINGERPRINT,
    expires_at: Date.now() + 60_000,
    created_at: Date.now(),
  })
}

describe('cachedResolve', () => {
  test('keeps the 30s revocation delay ceiling', () => {
    expect(RESOLVE_CACHE_TTL_MS).toBe(30_000)
  })

  test('loads once and serves repeats from the cache', async () => {
    let loads = 0
    const load = async () => ++loads

    expect(await cachedResolve('hit:1', load)).toBe(1)
    expect(await cachedResolve('hit:1', load)).toBe(1)
    expect(loads).toBe(1)
  })

  test('expires an entry after the TTL', async () => {
    const base = 1_700_000_000_000
    setSystemTime(base)
    let loads = 0
    const load = async () => ++loads

    await cachedResolve('expiry:1', load)
    setSystemTime(base + RESOLVE_CACHE_TTL_MS - 1)
    await cachedResolve('expiry:1', load)
    expect(loads).toBe(1)

    setSystemTime(base + RESOLVE_CACHE_TTL_MS + 1)
    await cachedResolve('expiry:1', load)
    expect(loads).toBe(2)
  })

  test('does not cache a failed load', async () => {
    let attempts = 0
    const failing = async () => {
      attempts++
      throw new Error('boom')
    }

    await expect(cachedResolve('error:1', failing)).rejects.toThrow('boom')
    expect(await cachedResolve('error:1', async () => ++attempts)).toBe(2)
  })

  test('shares one in-flight load between concurrent callers', async () => {
    let loads = 0
    let release!: (value: string) => void
    const load = () => {
      loads++
      return new Promise<string>((resolve) => {
        release = resolve
      })
    }

    const first = cachedResolve('concurrent:1', load)
    const second = cachedResolve('concurrent:1', load)
    expect(loads).toBe(1)

    release('done')
    expect(await first).toBe('done')
    expect(await second).toBe('done')
  })

  test('evicts the oldest entry once the cache is full', async () => {
    const loads = new Map<string, number>()
    const load = (key: string) => async () => {
      loads.set(key, (loads.get(key) ?? 0) + 1)
      return key
    }

    // The documented bound is 500 entries; the 501st evicts the first.
    for (let i = 0; i < 501; i++) {
      await cachedResolve(`bound:${i}`, load(`bound:${i}`))
    }

    // Check the survivor before re-inserting bound:0 (that insert evicts again).
    await cachedResolve('bound:1', load('bound:1'))
    expect(loads.get('bound:1')).toBe(1)

    await cachedResolve('bound:0', load('bound:0'))
    expect(loads.get('bound:0')).toBe(2)
  })

  test('clears only entries matching the prefix', async () => {
    let sessionLoads = 0
    let connLoads = 0
    const session = async () => ++sessionLoads
    const conn = async () => ++connLoads

    await cachedResolve('session:abc', session)
    await cachedResolve('conn:u1:c1', conn)

    clearResolveCache('session:')

    await cachedResolve('session:abc', session)
    await cachedResolve('conn:u1:c1', conn)
    expect(sessionLoads).toBe(2)
    expect(connLoads).toBe(1)
  })

  test('clears every entry when no prefix is given', async () => {
    let loads = 0
    const load = async () => ++loads

    await cachedResolve('clear:a', load)
    await cachedResolve('clear:b', load)
    clearResolveCache()
    await cachedResolve('clear:a', load)
    await cachedResolve('clear:b', load)

    expect(loads).toBe(4)
  })
})

describe('resolveConnectionSession caching', () => {
  test('reads and decrypts a session once within the TTL', async () => {
    await seedSession('t-single', 'u1')

    expect(await resolveConnectionSession('t-single', undefined, 'u1')).toEqual(
      PAYLOAD
    )
    expect(await resolveConnectionSession('t-single', undefined, 'u1')).toEqual(
      PAYLOAD
    )
    expect(selectReads).toBe(1)

    clearResolveCache('session:')
    await resolveConnectionSession('t-single', undefined, 'u1')
    expect(selectReads).toBe(2)
  })

  test('never serves one user the entry resolved for another', async () => {
    await seedSession('t-owner', 'u1')

    expect(await resolveConnectionSession('t-owner', undefined, 'u1')).toEqual(
      PAYLOAD
    )
    expect(
      await resolveConnectionSession('t-owner', undefined, 'u2')
    ).toBeNull()
    expect(selectReads).toBe(2)

    // u2's rejection was not cached: it reads again.
    expect(
      await resolveConnectionSession('t-owner', undefined, 'u2')
    ).toBeNull()
    expect(selectReads).toBe(3)

    // u1's own entry is untouched by the rejected lookups.
    expect(await resolveConnectionSession('t-owner', undefined, 'u1')).toEqual(
      PAYLOAD
    )
    expect(selectReads).toBe(3)
  })

  test('does not cache a missing session', async () => {
    expect(
      await resolveConnectionSession('t-missing', undefined, 'u1')
    ).toBeNull()
    expect(
      await resolveConnectionSession('t-missing', undefined, 'u1')
    ).toBeNull()
    expect(selectReads).toBe(2)
  })

  test('revocation clears cached sessions', async () => {
    await seedSession('t-revoke', 'u1')

    expect(await resolveConnectionSession('t-revoke', undefined, 'u1')).toEqual(
      PAYLOAD
    )
    await revokeConnectionSessionsForFingerprint(FINGERPRINT)
    expect(rows).toHaveLength(0)

    expect(
      await resolveConnectionSession('t-revoke', undefined, 'u1')
    ).toBeNull()
    expect(selectReads).toBe(2)
  })

  test('callers get independent copies of a cached payload', async () => {
    await seedSession('t-copy', 'u1')

    const first = await resolveConnectionSession('t-copy', undefined, 'u1')
    first!.credentials.password = 'mutated'

    const second = await resolveConnectionSession('t-copy', undefined, 'u1')
    expect(second?.credentials.password).toBe('secret')
    expect(selectReads).toBe(1)
  })
})
