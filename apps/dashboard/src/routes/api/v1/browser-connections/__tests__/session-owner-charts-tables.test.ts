/**
 * Cloud-mode ownership binding on the browser-connection charts/tables
 * resolve paths: a session minted by user A must not resolve for user B.
 *
 * The route harness needs cloud + a signed-in user, so this file mocks the
 * auth seams and the registries (a real chart/table name is irrelevant here)
 * while keeping `resolveProxyCredentials` and the session store real.
 *
 * Mocks are process-global, so this file relies on `bun test --isolate`.
 */

import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'

const OWNER = 'user_owner_test'

mock.module('@/lib/conversation-store/auth', () => ({
  resolveUserId: async () => OWNER,
}))
mock.module('@/lib/auth/api-guard', () => ({
  isAuthenticatedRequest: async () => true,
  hasValidChmApiKey: async () => false,
}))

import * as realChartRegistry from '@/lib/api/chart-registry'

mock.module('@/lib/api/chart-registry', () => ({
  ...realChartRegistry,
  hasChart: () => true,
  getChartQuery: () => ({ query: 'SELECT 1', permission: undefined }),
}))

import * as realQueryConfig from '@/lib/query-config'

mock.module('@/lib/query-config', () => ({
  ...realQueryConfig,
  getQueryConfigByName: () => ({ name: 't', sql: 'SELECT 1' }),
}))

import * as realPacks from '@/lib/query-config/declarative/pack-registry'

mock.module('@/lib/query-config/declarative/pack-registry', () => ({
  ...realPacks,
  ensurePacksLoaded: async () => {},
}))

mock.module('@/lib/feature-permissions/server', () => ({
  authorizeFeatureRequest: async () => null,
}))
mock.module('@/lib/connection-query/execute-connection-chart', () => ({
  executeConnectionChartQuery: async () => ({ data: [], metadata: {} }),
}))
mock.module('@/lib/connection-query/execute-connection-table', () => ({
  executeConnectionTableConfig: async () => ({ data: [], metadata: {} }),
}))

const { handlePost: chartsPost } = await import('../charts/$name')
const { handlePost: tablesPost } = await import('../tables/$name')
const { createConnectionSession } = await import(
  '@/lib/connection-sessions/store'
)
const { toSessionPayload } = await import(
  '@/lib/connection-query/resolve-credentials'
)

const CREDENTIALS = {
  host: 'http://8.8.8.8:8123',
  user: 'default',
  password: 'secret',
}

const ENV_KEYS = [
  'CHM_CLOUD_MODE',
  'CHM_AUTH_PROVIDER',
  'CHM_USER_CONNECTIONS_ENCRYPTION_KEY',
] as const
const saved: Record<string, string | undefined> = {}

beforeEach(() => {
  for (const key of ENV_KEYS) saved[key] = process.env[key]
  process.env.CHM_CLOUD_MODE = 'true'
  process.env.CHM_AUTH_PROVIDER = 'clerk'
  process.env.CHM_USER_CONNECTIONS_ENCRYPTION_KEY =
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
})

afterEach(() => {
  mock.restore()
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
})

function post(path: string, body: unknown): Request {
  return new Request(
    `https://dash.example.com/api/v1/browser-connections/${path}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }
  )
}

describe('charts: owner binding', () => {
  test('resolves a session minted by the signed-in user', async () => {
    const session = await createConnectionSession(
      toSessionPayload(CREDENTIALS),
      OWNER
    )

    const res = await chartsPost(
      post('charts/c', { sessionToken: session.token }),
      'c'
    )

    expect(res.status).toBe(200)
  })

  test('rejects a session minted by another user', async () => {
    const session = await createConnectionSession(
      toSessionPayload(CREDENTIALS),
      'another-user'
    )

    const res = await chartsPost(
      post('charts/c', { sessionToken: session.token }),
      'c'
    )

    expect(res.status).toBe(400)
  })
})

describe('tables: owner binding', () => {
  test('resolves a session minted by the signed-in user', async () => {
    const session = await createConnectionSession(
      toSessionPayload(CREDENTIALS),
      OWNER
    )

    const res = await tablesPost(
      post('tables/t', { sessionToken: session.token }),
      't'
    )

    expect(res.status).toBe(200)
  })

  test('rejects a session minted by another user', async () => {
    const session = await createConnectionSession(
      toSessionPayload(CREDENTIALS),
      'another-user'
    )

    const res = await tablesPost(
      post('tables/t', { sessionToken: session.token }),
      't'
    )

    expect(res.status).toBe(400)
  })
})
