/**
 * PeerDB rules route: the log-alert settings round-trip through the real store
 * (a reserved `alert_channel_config` row) on an in-memory SQLite, and never
 * show up as a rule. A saved mirror rule lands under the instance owner the
 * sweep reads, not under the signed-in caller's owner.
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

/** Smallest D1-shaped wrapper over bun:sqlite. */
function sqliteHealthDb(): HealthSqlDb {
  const sqlite = new Database(':memory:')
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

const realPlatform = { ...(await import('@chm/platform')) }
const db = sqliteHealthDb()
let hasDb = true
// Same columns as the production `alert_channel_config` table.
await db
  .prepare(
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
  .run()
mock.module('@chm/platform', () => ({
  ...realPlatform,
  getPlatformBindings: () => ({
    getD1Database: () => (hasDb ? db : undefined),
  }),
}))
afterAll(() => {
  mock.module('@chm/platform', () => ({ ...realPlatform }))
})

// Other test files leave their own mock of the owner/sign-in helpers behind,
// so pin both here and put the previous module back afterwards.
const authPath = '@/lib/health/alert-routing-auth'
const priorAuth = { ...(await import(authPath)) }
let signInRequired = false
// The owner a signed-in caller resolves to; '' means no session.
let configOwner = ''
mock.module(authPath, () => ({
  ...priorAuth,
  SINGLE_TENANT_OWNER_ID: '',
  resolveConfigOwner: async () => configOwner,
  requiresSignInForWrite: () => signInRequired,
}))
afterAll(() => {
  mock.module(authPath, () => ({ ...priorAuth }))
})

const route = await import('../peerdb-rules')

const URL_BASE = 'https://dash.example.com/api/v1/health/peerdb-rules'
const KEYS = [
  'CHM_CLOUD_MODE',
  'CHM_DEPLOYMENT_MODE',
  'CHM_AUTH_PROVIDER',
  'PEERDB_LOG_ALERT_LEVEL',
  'PEERDB_LOG_PATTERN_SPIKE_COUNT',
] as const
const saved: Record<string, string | undefined> = {}

beforeEach(async () => {
  hasDb = true
  signInRequired = false
  configOwner = ''
  await db.prepare('DELETE FROM alert_channel_config').run()
  for (const k of KEYS) saved[k] = process.env[k]
  for (const k of KEYS) delete process.env[k]
})
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

const put = (body: unknown) =>
  route.__handlePutSettingsForTests(
    new Request(URL_BASE, { method: 'PUT', body: JSON.stringify(body) })
  )

interface Body {
  rules: unknown[]
  logSettings: {
    logLevel: string
    spikeCount: number
    sources: { logLevel: string; spikeCount: string }
  }
}
const get = async () =>
  (await (
    await route.__handleGetForTests(new Request(URL_BASE))
  ).json()) as Body

const postRule = (body: unknown) =>
  route.__handlePostForTests(
    new Request(URL_BASE, { method: 'POST', body: JSON.stringify(body) })
  )

describe('PeerDB log-alert settings through the rules route', () => {
  test('GET reports the defaults when nothing is saved', async () => {
    const body = await get()
    expect(body.logSettings).toMatchObject({
      logLevel: 'error',
      spikeCount: 50,
      sources: { logLevel: 'default', spikeCount: 'default' },
    })
  })

  test('GET reports the environment values and says so', async () => {
    process.env.PEERDB_LOG_ALERT_LEVEL = 'warn'
    process.env.PEERDB_LOG_PATTERN_SPIKE_COUNT = '75'
    const body = await get()
    expect(body.logSettings).toMatchObject({
      logLevel: 'warn',
      spikeCount: 75,
      sources: { logLevel: 'env', spikeCount: 'env' },
    })
  })

  test('PUT saves, and the saved value beats the environment', async () => {
    process.env.PEERDB_LOG_ALERT_LEVEL = 'warn'
    const res = await put({ logLevel: 'error', spikeCount: 12 })
    expect(res.status).toBe(200)
    const body = await get()
    expect(body.logSettings).toMatchObject({
      logLevel: 'error',
      spikeCount: 12,
      sources: { logLevel: 'saved', spikeCount: 'saved' },
    })
  })

  test('the settings row is not listed as a rule', async () => {
    await put({ logLevel: 'warn', spikeCount: 5 })
    expect((await get()).rules).toEqual([])
  })

  test('DELETE ?settings=log-alert goes back to env and defaults', async () => {
    await put({ logLevel: 'warn', spikeCount: 5 })
    const res = await route.__handleDeleteForTests(
      new Request(`${URL_BASE}?settings=log-alert`, { method: 'DELETE' })
    )
    expect(res.status).toBe(200)
    expect((await get()).logSettings.sources.logLevel).toBe('default')
  })

  test('PUT rejects a level or count the sweep could not use', async () => {
    expect((await put({ logLevel: 'info', spikeCount: 10 })).status).toBe(400)
    expect((await put({ logLevel: 'warn', spikeCount: 0 })).status).toBe(400)
    expect((await put({ logLevel: 'warn', spikeCount: 1.5 })).status).toBe(400)
    expect((await get()).logSettings.sources.logLevel).toBe('default')
  })

  test('PUT and DELETE return 501 when there is no alert settings database', async () => {
    hasDb = false
    expect((await put({ logLevel: 'warn', spikeCount: 5 })).status).toBe(501)
    const del = await route.__handleDeleteForTests(
      new Request(`${URL_BASE}?settings=log-alert`, { method: 'DELETE' })
    )
    expect(del.status).toBe(501)
  })

  test('a Clerk caller with no session cannot write the settings (401)', async () => {
    signInRequired = true
    expect((await put({ logLevel: 'warn', spikeCount: 5 })).status).toBe(401)
    const del = await route.__handleDeleteForTests(
      new Request(`${URL_BASE}?settings=log-alert`, { method: 'DELETE' })
    )
    expect(del.status).toBe(401)
    signInRequired = false
    expect((await get()).logSettings.sources.logLevel).toBe('default')
  })
})

describe('PeerDB mirror rules', () => {
  test('a rule saved while signed in is stored under the owner the sweep reads', async () => {
    // A signed-in caller resolves to a real Clerk/billing owner, not ''.
    configOwner = 'billing_owner_signed_in'
    const res = await postRule({
      check: 'lag',
      matchKind: 'exact',
      match: 'mirror-a',
      warning: 10,
      critical: 20,
    })
    expect(res.status).toBe(201)
    const { rule } = (await res.json()) as { rule: { id: string } }

    // The sweep reads listPeerDBRules('') (lib/health/server-sweep.ts).
    const { listPeerDBRules } = await import('@/lib/peerdb/alert-rules-store')
    const sweepRules = await listPeerDBRules('')
    expect(sweepRules.map((r) => r.id)).toContain(rule.id)

    const row = (await db
      .prepare('SELECT owner_id FROM peerdb_alert_rules WHERE id = ?')
      .bind(rule.id)
      .first()) as { owner_id: string } | null
    expect(row?.owner_id).toBe('')
  })
})
