/**
 * Instance settings the health sweep reads (#4446, #4444): digest window, log
 * alert level, PeerDB log alert settings and notification limits. Real routes, permission gate, owner
 * resolution, stores (in-memory SQLite) and sweep context; only the Clerk
 * session and the D1 binding are faked.
 */

import type { HealthSqlDb, HealthSqlStatement } from '@/lib/health/sql-db'

import { Database } from 'bun:sqlite'
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  test,
} from 'bun:test'
import { installHealthPlatformMock } from '@/lib/health/__tests__/platform-mock'

/** Smallest D1-shaped wrapper over bun:sqlite. */
function sqliteHealthDb(sqlite: Database): HealthSqlDb {
  const statement = (
    query: string,
    values: unknown[] = []
  ): HealthSqlStatement => ({
    bind: (...v) => statement(query, v),
    all: async <T>() => ({
      results: sqlite.query(query).all(...(values as never[])) as T[],
      success: true,
      meta: {},
    }),
    first: async <T>() =>
      (sqlite.query(query).get(...(values as never[])) as T | null) ?? null,
    run: async () => {
      sqlite.query(query).run(...(values as never[]))
      return { results: [], success: true, meta: {} }
    },
  })
  return {
    prepare: (q) => statement(q),
    batch: async (list) => {
      for (const s of list) await s.run()
      return []
    },
  }
}

const sqlite = new Database(':memory:')
// Same columns as the production `alert_channel_config` table.
sqlite.run(
  `CREATE TABLE alert_channel_config (
    owner_id TEXT NOT NULL,
    channel TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    min_severity TEXT,
    target_json TEXT,
    secret TEXT,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (owner_id, channel)
  )`
)
const db = sqliteHealthDb(sqlite)
installHealthPlatformMock(() => db)

let sessionUserId: string | null = null
const realClerk = { ...(await import('@clerk/tanstack-react-start/server')) }
mock.module('@clerk/tanstack-react-start/server', () => ({
  ...realClerk,
  auth: async () => ({ userId: sessionUserId }),
}))

const ENV = {
  CHM_AUTH_PROVIDER: 'clerk',
  CHM_CLERK_PUBLIC_READ: 'true',
  CLERK_SECRET_KEY: 'sk_test_fake',
  CHM_CLOUD_MODE: 'false',
  CHM_DEPLOYMENT_MODE: 'oss',
  HEALTH_ALERT_DIGEST_MINUTES: '5',
  HEALTH_LOG_ALERT_MIN_LEVEL: 'Critical',
  PEERDB_LOG_ALERT_LEVEL: 'error',
  HEALTH_ALERT_MAX_PER_DESTINATION: '25',
  HEALTH_ALERT_BACKOFF_MAX_MINUTES: '',
}
const savedEnv = Object.fromEntries(
  Object.keys(ENV).map((k) => [k, process.env[k]])
)

const { _resetAppConfigCache } = await import(
  '@/lib/feature-permissions/server'
)
const digest = await import('../alert-digest')
const logLevel = await import('../log-alert-level')
const peerdb = await import('../peerdb-rules')
const limits = await import('../notification-limits')
const { registerBuiltinRules } = await import('@/lib/alerting/builtin-rules')
// As the sweep's own entry point does.
registerBuiltinRules()
const { resolveSweepContext } = await import(
  '@/lib/health/sweep/resolve-config'
)
const { getPeerDBLogAlertSettings } = await import(
  '@/lib/peerdb/log-alert-settings-store'
)

beforeEach(() => {
  installHealthPlatformMock(() => db)
  Object.assign(process.env, ENV)
  _resetAppConfigCache()
  sessionUserId = 'user_admin'
  sqlite.run('DELETE FROM alert_channel_config')
})
afterEach(() => {
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  _resetAppConfigCache()
})
afterAll(() => {
  mock.module('@clerk/tanstack-react-start/server', () => ({ ...realClerk }))
})

const BASE = 'https://dash.example.com/api/v1/health'
const req = (path: string, method: string, body?: unknown) =>
  new Request(`${BASE}/${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

const putDigest = () =>
  digest.__handlePutForTests(
    req('alert-digest', 'PUT', { enabled: true, windowMinutes: 45 })
  )
const putLevel = () =>
  logLevel.__handlePutForTests(
    req('log-alert-level', 'PUT', { level: 'Warning' })
  )
const putPeerDB = () =>
  peerdb.__handlePutSettingsForTests(
    req('peerdb-rules', 'PUT', { logLevel: 'warn', spikeCount: 7 })
  )
const resetPeerDB = () =>
  peerdb.__handleDeleteForTests(
    req('peerdb-rules?settings=log-alert', 'DELETE')
  )
const putLimits = (
  body: unknown = { maxPerDestination: 3, backoffMaxMinutes: 120 }
) => limits.__handlePutForTests(req('notification-limits', 'PUT', body))
const writes = [putDigest, putLevel, putPeerDB, resetPeerDB, () => putLimits()]

const getDigest = async () =>
  (await (await digest.__handleGetForTests()).json()) as Record<string, unknown>
const getLevel = async () =>
  (await (await logLevel.__handleGetForTests()).json()) as Record<
    string,
    unknown
  >
const getPeerDB = async () =>
  (await (
    await peerdb.__handleGetForTests(req('peerdb-rules', 'GET'))
  ).json()) as Record<string, unknown>

const getLimits = async () =>
  (await (await limits.__handleGetForTests()).json()) as Record<string, unknown>

async function sweepLimits() {
  const ctx = await resolveSweepContext()
  return {
    maxPerDestination: ctx.maxPerDestination,
    repeatBackoffMaxMs: ctx.repeatBackoffMaxMs,
    repeatBackoffExplicit: ctx.repeatBackoffExplicit,
  }
}

async function sweepSees() {
  const ctx = await resolveSweepContext()
  const logRule = ctx.rules.find((r) => r.id === 'fatal-log-entries')
  return {
    digestWindowMs: ctx.digestWindowMs,
    logSql: String(logRule?.sql),
    peerdb: await getPeerDBLogAlertSettings(''),
  }
}

const rowCount = () =>
  (
    sqlite.query('SELECT count(*) AS n FROM alert_channel_config').get() as {
      n: number
    }
  ).n

describe('self-hosted with Clerk', () => {
  test('a signed-in write changes what the sweep uses', async () => {
    const before = await sweepSees()
    expect(before.digestWindowMs).toBe(5 * 60_000)
    expect(before.logSql).not.toContain("'Warning'")
    expect(before.peerdb.logLevel).toBe('error')

    expect((await putDigest()).status).toBe(200)
    expect((await putLevel()).status).toBe(200)
    expect((await putPeerDB()).status).toBe(200)

    const after = await sweepSees()
    expect(after.digestWindowMs).toBe(45 * 60_000)
    expect(after.logSql).toContain("'Warning'")
    expect(after.peerdb).toMatchObject({ logLevel: 'warn', spikeCount: 7 })

    expect((await resetPeerDB()).status).toBe(200)
    expect((await sweepSees()).peerdb.sources.logLevel).toBe('env')
  })

  test('every reader sees the saved instance value', async () => {
    await putDigest()
    await putLevel()
    await putPeerDB()

    sessionUserId = 'user_other'
    expect(await getPeerDB()).toMatchObject({
      logSettings: { logLevel: 'warn', spikeCount: 7 },
      logSettingsEditable: true,
    })
    sessionUserId = null
    expect(await getDigest()).toMatchObject({
      windowMinutes: 45,
      hasRow: true,
      editable: true,
    })
    expect(await getLevel()).toMatchObject({
      level: 'Warning',
      hasRow: true,
      editable: true,
    })
  })

  test('a caller with no session cannot write', async () => {
    sessionUserId = null
    for (const write of writes) expect((await write()).status).toBe(401)
    expect(rowCount()).toBe(0)
  })

  test('a disabled settings feature refuses a signed-in write', async () => {
    process.env.CHM_DISABLED_FEATURES = 'settings'
    _resetAppConfigCache()
    try {
      for (const write of writes) expect((await write()).status).toBe(404)
    } finally {
      delete process.env.CHM_DISABLED_FEATURES
    }
    expect(rowCount()).toBe(0)
  })
})

describe('notification limits (#4444)', () => {
  const inherited = {
    maxPerDestination: 25,
    repeatBackoffMaxMs: 1440 * 60_000,
    repeatBackoffExplicit: false,
  }

  test('saved limits replace the env and default values in the sweep', async () => {
    expect(await sweepLimits()).toEqual(inherited)
    expect((await putLimits()).status).toBe(200)
    expect(await sweepLimits()).toEqual({
      maxPerDestination: 3,
      repeatBackoffMaxMs: 120 * 60_000,
      repeatBackoffExplicit: true,
    })
  })

  test('a blank back-off stays the warnings-only default', async () => {
    await putLimits({ maxPerDestination: 4, backoffMaxMinutes: null })
    expect(await sweepLimits()).toEqual({ ...inherited, maxPerDestination: 4 })
  })

  test('0 turns the cap and the back-off off', async () => {
    await putLimits({ maxPerDestination: 0, backoffMaxMinutes: 0 })
    expect(await sweepLimits()).toEqual({
      maxPerDestination: 0,
      repeatBackoffMaxMs: null,
      repeatBackoffExplicit: true,
    })
  })

  test('saving both blank goes back to the server values', async () => {
    await putLimits()
    await putLimits({ maxPerDestination: null, backoffMaxMinutes: null })
    expect(await sweepLimits()).toEqual(inherited)
  })

  test('GET reports saved, inherited and effective values', async () => {
    await putLimits({ maxPerDestination: 3, backoffMaxMinutes: null })
    expect(await getLimits()).toMatchObject({
      saved: { maxPerDestination: 3, backoffMaxMinutes: null },
      inherited: { maxPerDestination: 25, backoffMaxMinutes: 1440 },
      effective: { maxPerDestination: 3, backoffExplicit: false },
      editable: true,
    })
  })

  test('rejects a value the sweep could not use', async () => {
    for (const body of [
      { maxPerDestination: -1, backoffMaxMinutes: null },
      { maxPerDestination: 1.5, backoffMaxMinutes: null },
      { maxPerDestination: null, backoffMaxMinutes: '60' },
      { maxPerDestination: 3 },
    ]) {
      expect((await putLimits(body)).status).toBe(400)
    }
    expect(rowCount()).toBe(0)
  })

  test('cloud shows the operator values as read-only', async () => {
    process.env.CHM_CLOUD_MODE = 'true'
    expect(await getLimits()).toMatchObject({
      effective: { maxPerDestination: 25, backoffMaxMinutes: 1440 },
      editable: false,
    })
  })
})

describe('cloud mode', () => {
  beforeEach(() => {
    process.env.CHM_CLOUD_MODE = 'true'
  })

  test('a signed-in write is refused and says the operator sets it', async () => {
    for (const write of writes) {
      const res = await write()
      expect(res.status).toBe(403)
      const body = (await res.json()) as { error: { message: string } }
      expect(body.error.message).toContain('set by the operator')
    }
    expect(rowCount()).toBe(0)
  })

  test('an anonymous write is refused', async () => {
    sessionUserId = null
    for (const write of writes) expect((await write()).status).toBe(401)
    expect(rowCount()).toBe(0)
  })

  test('reads show the operator env values as read-only', async () => {
    expect(await getDigest()).toMatchObject({
      windowMinutes: 5,
      source: 'env',
      editable: false,
    })
    expect(await getLevel()).toMatchObject({
      level: 'Critical',
      source: 'env',
      editable: false,
    })
    expect(await getPeerDB()).toMatchObject({
      logSettings: { logLevel: 'error', sources: { logLevel: 'env' } },
      logSettingsEditable: false,
    })
  })
})
