/**
 * Route-level tests for GET/PUT /api/v1/reports/subscription (#2783 / #2790).
 *
 * Covers the auth gates, the weekly-cadence plan gate (403), owner scoping,
 * host-id validation and the persistence-unavailable path. The store and plan
 * modules are mocked at the boundary and restored in `afterAll` (bun mocks are
 * process-global).
 */

import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

const realFeaturePermissions = {
  ...(await import('@/lib/feature-permissions/server')),
}
const realRoutingAuth = { ...(await import('@/lib/health/alert-routing-auth')) }
const realUserSubscription = {
  ...(await import('@/lib/billing/user-subscription')),
}
const realReportFanout = { ...(await import('@/lib/insights/report-fanout')) }
const realSubscriptionStore = {
  ...(await import('@/lib/insights/report-subscription-store')),
}
const realClickhouseConfig = {
  ...(await import('@/lib/api/clickhouse-config')),
}

// Per-test answers.
let gateResponse: Response | null = null
let owner: string | Response = ''
let signInRequired = false
let planId = 'free'
let subscription: unknown = null
let saveResult = true

const authorize = mock(async () => gateResponse)
const resolveOwner = mock(async () => owner)
const requiresSignIn = mock(() => signInRequired)
const getPlan = mock(async () => ({ id: planId }))
const weeklyAllowed = mock((id: string) => id !== 'free')
const getSubscription = mock(async () => subscription)
const saveSubscription = mock(async () => saveResult)
const getConfigs = mock(() => [
  { id: 0, host: 'http://localhost:8123', user: 'default', password: '' },
  { id: 1, host: 'http://localhost:8124', user: 'default', password: '' },
])

mock.module('@/lib/feature-permissions/server', () => ({
  ...realFeaturePermissions,
  authorizeFeatureRequest: authorize,
}))
mock.module('@/lib/health/alert-routing-auth', () => ({
  ...realRoutingAuth,
  resolveConfigOwner: resolveOwner,
  requiresSignInForWrite: requiresSignIn,
}))
mock.module('@/lib/billing/user-subscription', () => ({
  ...realUserSubscription,
  getPlanForOwner: getPlan,
}))
mock.module('@/lib/insights/report-fanout', () => ({
  ...realReportFanout,
  weeklyReportsAllowed: weeklyAllowed,
}))
mock.module('@/lib/insights/report-subscription-store', () => ({
  ...realSubscriptionStore,
  getReportSubscription: getSubscription,
  saveReportSubscription: saveSubscription,
}))
mock.module('@/lib/api/clickhouse-config', () => ({
  ...realClickhouseConfig,
  getClickHouseConfigsFromEnv: getConfigs,
}))

afterAll(() => {
  mock.module('@/lib/feature-permissions/server', () => ({
    ...realFeaturePermissions,
  }))
  mock.module('@/lib/health/alert-routing-auth', () => ({ ...realRoutingAuth }))
  mock.module('@/lib/billing/user-subscription', () => ({
    ...realUserSubscription,
  }))
  mock.module('@/lib/insights/report-fanout', () => ({ ...realReportFanout }))
  mock.module('@/lib/insights/report-subscription-store', () => ({
    ...realSubscriptionStore,
  }))
  mock.module('@/lib/api/clickhouse-config', () => ({
    ...realClickhouseConfig,
  }))
})

beforeEach(() => {
  gateResponse = null
  owner = ''
  signInRequired = false
  planId = 'free'
  subscription = null
  saveResult = true
  authorize.mockClear()
  resolveOwner.mockClear()
  requiresSignIn.mockClear()
  getPlan.mockClear()
  getSubscription.mockClear()
  saveSubscription.mockClear()
})

type Handler = (ctx: { request: Request }) => Promise<Response>

const { Route } = await import('./subscription')
const handlers = (
  Route.options.server as unknown as {
    handlers: { GET: Handler; PUT: Handler }
  }
).handlers

const URL = 'https://dash.example.com/api/v1/reports/subscription'

function get(): Request {
  return new Request(URL)
}

function put(body: unknown): Request {
  return new Request(URL, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const unauthorized = () =>
  Response.json({ error: 'Authentication required' }, { status: 401 })

describe('GET /api/v1/reports/subscription', () => {
  test('an unauthenticated caller gets the gate 401', async () => {
    gateResponse = Response.json(
      { error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in' } },
      { status: 401 }
    )

    const res = await handlers.GET({ request: get() })

    expect(res.status).toBe(401)
    expect(resolveOwner).not.toHaveBeenCalled()
    expect(getSubscription).not.toHaveBeenCalled()
  })

  test('returns the default subscription and the free plan weekly gate', async () => {
    owner = 'user_1'

    const res = await handlers.GET({ request: get() })

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      success: boolean
      subscription: unknown
      weeklyAllowed: boolean
    }
    expect(body.success).toBe(true)
    expect(body.subscription).toEqual({
      ownerId: 'user_1',
      cadence: 'off',
      hostIds: [0],
      lastSentAt: null,
      lastStatus: null,
    })
    expect(body.weeklyAllowed).toBe(false)
  })

  test('returns a saved subscription and allows weekly on a paid plan', async () => {
    owner = 'user_1'
    planId = 'pro'
    subscription = {
      ownerId: 'user_1',
      cadence: 'weekly',
      hostIds: [0],
      lastSentAt: 1,
      lastStatus: 'ok',
    }

    const res = await handlers.GET({ request: get() })

    const body = (await res.json()) as {
      subscription: unknown
      weeklyAllowed: boolean
    }
    expect(body.subscription).toEqual(subscription)
    expect(body.weeklyAllowed).toBe(true)
    expect(getSubscription).toHaveBeenCalledWith('user_1')
  })

  test('OSS single tenant is never plan-gated', async () => {
    const res = await handlers.GET({ request: get() })

    const body = (await res.json()) as { weeklyAllowed: boolean }
    expect(body.weeklyAllowed).toBe(true)
  })
})

describe('PUT /api/v1/reports/subscription', () => {
  test('an unauthenticated caller gets the gate 401', async () => {
    gateResponse = Response.json({ error: 'nope' }, { status: 401 })

    const res = await handlers.PUT({ request: put({ cadence: 'off' }) })

    expect(res.status).toBe(401)
    expect(saveSubscription).not.toHaveBeenCalled()
  })

  test('passes through a 401 from owner resolution', async () => {
    owner = unauthorized()

    const res = await handlers.PUT({ request: put({ cadence: 'off' }) })

    expect(res.status).toBe(401)
    expect(saveSubscription).not.toHaveBeenCalled()
  })

  test('an unsigned write under Clerk auth is 401', async () => {
    signInRequired = true

    const res = await handlers.PUT({ request: put({ cadence: 'off' }) })

    expect(res.status).toBe(401)
    const body = (await res.json()) as { error: { message: string } }
    expect(body.error.message).toContain('Sign in')
  })

  test('a non-JSON body is 400', async () => {
    const res = await handlers.PUT({
      request: new Request(URL, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: '{',
      }),
    })

    expect(res.status).toBe(400)
  })

  test('an unknown cadence is 400', async () => {
    const res = await handlers.PUT({ request: put({ cadence: 'daily' }) })

    expect(res.status).toBe(400)
  })

  test('weekly on the free plan is 403', async () => {
    owner = 'user_1'

    const res = await handlers.PUT({
      request: put({ cadence: 'weekly', hostIds: [0] }),
    })

    expect(res.status).toBe(403)
    expect(saveSubscription).not.toHaveBeenCalled()
  })

  test('weekly on a paid plan saves with the resolved owner and configured hosts', async () => {
    owner = 'user_1'
    planId = 'pro'

    const res = await handlers.PUT({
      request: put({ cadence: 'weekly', hostIds: [1, 0, 99, 0] }),
    })

    expect(res.status).toBe(200)
    expect(saveSubscription).toHaveBeenCalledTimes(1)
    expect(saveSubscription).toHaveBeenCalledWith('user_1', 'weekly', [0, 1])
  })

  test('a non-off cadence with no configured host is 400', async () => {
    owner = 'user_1'
    planId = 'pro'

    const res = await handlers.PUT({
      request: put({ cadence: 'weekly', hostIds: [99] }),
    })

    expect(res.status).toBe(400)
    expect(saveSubscription).not.toHaveBeenCalled()
  })

  test('off cadence with no hosts is allowed', async () => {
    const res = await handlers.PUT({ request: put({ cadence: 'off' }) })

    expect(res.status).toBe(200)
    expect(saveSubscription).toHaveBeenCalledWith('', 'off', [])
  })

  test('persistence unavailable is 503', async () => {
    saveResult = false

    const res = await handlers.PUT({ request: put({ cadence: 'off' }) })

    expect(res.status).toBe(503)
  })
})
