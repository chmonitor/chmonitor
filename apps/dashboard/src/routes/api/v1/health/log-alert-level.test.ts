/**
 * Auth and validation for the log alert level API (#4445). Store and owner
 * resolution are mocked so the test covers only the route contract: writes go
 * through the `settings` gate, cloud-anon writes are refused, a bad level is
 * a 400, a missing backend is a 501.
 */

import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

let authorizeFeatureRequest = mock(
  async (..._args: unknown[]): Promise<Response | null> => null
)
const realFeaturePermissions = {
  ...(await import('@/lib/feature-permissions/server')),
}
mock.module('@/lib/feature-permissions/server', () => ({
  authorizeFeatureRequest: (...args: unknown[]) =>
    authorizeFeatureRequest(...args),
}))

let requiresSignIn = false
const realAlertRoutingAuth = {
  ...(await import('@/lib/health/alert-routing-auth')),
}
mock.module('@/lib/health/alert-routing-auth', () => ({
  resolveConfigOwner: async () => '',
  SINGLE_TENANT_OWNER_ID: '',
  requiresSignInForWrite: () => requiresSignIn,
}))

let row: string | null = null
let effective = { level: 'Fatal', source: 'default' }
let saveOk = true
const setCalls: string[] = []
const realStore = {
  ...(await import('@/lib/health/log-alert-level-store')),
}
mock.module('@/lib/health/log-alert-level-store', () => ({
  getLogAlertLevel: async () => row,
  resolveLogAlertLevel: async () => effective,
  setLogAlertLevel: async (_owner: string, level: string) => {
    setCalls.push(level)
    return saveOk ? level : null
  },
}))

const { __handleGetForTests: handleGet, __handlePutForTests: handlePut } =
  await import('./log-alert-level')

const url = 'http://localhost/api/v1/health/log-alert-level'
const put = (body: unknown) =>
  new Request(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

beforeEach(() => {
  authorizeFeatureRequest = mock(async () => null)
  requiresSignIn = false
  row = null
  effective = { level: 'Fatal', source: 'default' }
  saveOk = true
  setCalls.length = 0
})

describe('GET /api/v1/health/log-alert-level', () => {
  test('reports the effective level and whether a row is saved', async () => {
    row = 'Error'
    effective = { level: 'Error', source: 'd1' }
    const json = (await (await handleGet(new Request(url))).json()) as Record<
      string,
      unknown
    >
    expect(json).toMatchObject({
      success: true,
      level: 'Error',
      source: 'd1',
      hasRow: true,
      defaultLevel: 'Fatal',
      levels: ['Fatal', 'Critical', 'Error', 'Warning'],
    })
  })

  test('no row => hasRow false', async () => {
    const json = (await (await handleGet(new Request(url))).json()) as Record<
      string,
      unknown
    >
    expect(json).toMatchObject({ level: 'Fatal', hasRow: false })
  })
})

describe('PUT /api/v1/health/log-alert-level', () => {
  test('saves a valid level (case-insensitive)', async () => {
    const res = await handlePut(put({ level: 'error' }))
    expect(res.status).toBe(200)
    expect(setCalls).toEqual(['Error'])
  })

  test('is gated by the settings write permission', async () => {
    authorizeFeatureRequest = mock(
      async () => new Response('nope', { status: 403 })
    )
    const res = await handlePut(put({ level: 'Error' }))
    expect(res.status).toBe(403)
    expect(setCalls).toHaveLength(0)
    expect(authorizeFeatureRequest.mock.calls[0]?.[0]).toMatchObject({
      feature: 'settings',
      operation: 'write',
    })
  })

  test('cloud-anon writes are 401', async () => {
    requiresSignIn = true
    const res = await handlePut(put({ level: 'Error' }))
    expect(res.status).toBe(401)
    expect(setCalls).toHaveLength(0)
  })

  test('an unknown level or bad JSON is a 400', async () => {
    expect((await handlePut(put({ level: 'Trace' }))).status).toBe(400)
    expect((await handlePut(put({}))).status).toBe(400)
    const bad = new Request(url, { method: 'PUT', body: 'not json' })
    expect((await handlePut(bad)).status).toBe(400)
    expect(setCalls).toHaveLength(0)
  })

  test('no storage backend is a 501', async () => {
    saveOk = false
    expect((await handlePut(put({ level: 'Error' }))).status).toBe(501)
  })
})

afterAll(() => {
  mock.module('@/lib/feature-permissions/server', () => realFeaturePermissions)
  mock.module('@/lib/health/alert-routing-auth', () => realAlertRoutingAuth)
  mock.module('@/lib/health/log-alert-level-store', () => realStore)
})
