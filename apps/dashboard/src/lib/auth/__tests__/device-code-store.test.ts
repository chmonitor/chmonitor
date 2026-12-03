import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

// device-code-store → @chm/platform → cloudflare:workers (Node/bun has no
// workerd builtins). Stub both so memory fallback can be unit-tested.
mock.module('cloudflare:workers', () => ({ env: {} }))
let fakeDb: unknown = null
mock.module('@chm/platform', () => ({
  getPlatformBindings: () => ({
    getD1Database: () => fakeDb,
  }),
}))

const {
  __resetDeviceCodeMemoryForTests,
  approveUserCode,
  getByDeviceCode,
  insertDeviceCode,
  markConsumed,
} = await import('../device-code-store')

describe('device-code-store memory fallback', () => {
  beforeEach(() => {
    __resetDeviceCodeMemoryForTests()
  })

  afterEach(() => {
    __resetDeviceCodeMemoryForTests()
    fakeDb = null
  })

  it('inserts, approves, and consumes a code in memory', async () => {
    const now = Date.now()
    const ok = await insertDeviceCode({
      deviceCode: 'dev-1',
      userCode: 'abcd-efgh',
      clientId: 'chm-cli',
      createdAt: now,
      expiresAt: now + 60_000,
    })
    expect(ok).toBe(true)

    const pending = await getByDeviceCode('dev-1')
    expect(pending?.userCode).toBe('ABCD-EFGH')
    expect(pending?.approvedAt).toBeNull()

    const approved = await approveUserCode('abcd-efgh', 'self-hosted')
    expect(approved).toEqual({ ok: true })

    const after = await getByDeviceCode('dev-1')
    expect(after?.userId).toBe('self-hosted')
    expect(after?.approvedAt).not.toBeNull()

    expect(await markConsumed('dev-1')).toBe('consumed')
    expect(await markConsumed('dev-1')).toBe('raced')
    const consumed = await getByDeviceCode('dev-1')
    expect(consumed?.consumedAt).not.toBeNull()
  })

  it('rejects approve of unknown / expired codes', async () => {
    expect(await approveUserCode('NOPE-CODE', 'u')).toEqual({
      ok: false,
      error: 'not_found',
    })

    const now = Date.now()
    await insertDeviceCode({
      deviceCode: 'dev-exp',
      userCode: 'EXPI-RED1',
      clientId: 'chm-cli',
      createdAt: now - 10_000,
      expiresAt: now - 1,
    })
    expect(await approveUserCode('EXPI-RED1', 'u')).toEqual({
      ok: false,
      error: 'expired',
    })
  })
})

/** Minimal D1 fake: every statement reports `changes` rows, or throws. */
function fakeD1(opts: { changes?: number; failAll?: boolean }) {
  return {
    prepare: (sql: string) => ({
      bind: () => ({
        run: async () => ({ meta: { changes: opts.changes ?? 1 } }),
        first: async () => ({
          device_code: 'dev-d1',
          user_code: 'D1D1-D1D1',
          client_id: 'chm-cli',
          created_at: 1,
          expires_at: Date.now() + 60_000,
          interval_sec: 5,
          approved_at: null,
          user_id: null,
          consumed_at: null,
          last_poll_at: null,
        }),
      }),
      run: async () => {
        if (opts.failAll) throw new Error(`d1 down: ${sql.slice(0, 20)}`)
        return { meta: { changes: 0 } }
      },
    }),
  }
}

describe('device-code-store D1 outcomes', () => {
  beforeEach(() => {
    __resetDeviceCodeMemoryForTests()
  })
  afterEach(() => {
    __resetDeviceCodeMemoryForTests()
    fakeDb = null
  })

  it('markConsumed distinguishes consumed, raced and store error', async () => {
    fakeDb = fakeD1({ changes: 1 })
    expect(await markConsumed('dev-d1')).toBe('consumed')
    __resetDeviceCodeMemoryForTests()
    fakeDb = fakeD1({ changes: 0 })
    expect(await markConsumed('dev-d1')).toBe('raced')
    __resetDeviceCodeMemoryForTests()
    fakeDb = fakeD1({ failAll: true })
    expect(await markConsumed('dev-d1')).toBe('error')
  })

  it('approveUserCode reports already_approved when the UPDATE lost the race', async () => {
    fakeDb = fakeD1({ changes: 0 })
    expect(await approveUserCode('d1d1-d1d1', 'u')).toEqual({
      ok: false,
      error: 'already_approved',
    })
    __resetDeviceCodeMemoryForTests()
    fakeDb = fakeD1({ changes: 1 })
    expect(await approveUserCode('d1d1-d1d1', 'u')).toEqual({ ok: true })
  })
})
