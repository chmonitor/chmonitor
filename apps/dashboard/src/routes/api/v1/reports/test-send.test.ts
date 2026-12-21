/**
 * Route-level tests for POST /api/v1/reports/test-send (#2790).
 *
 * This route triggers real outbound sends to the caller's channels, so the
 * tests assert the auth gates and the delivery contract with call counts, not
 * just status codes: `deliverReport` runs exactly once per report and its
 * per-channel outcome comes back unchanged. Delivery is mocked at the module
 * boundary and restored in `afterAll` (bun mocks are process-global).
 */

import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

const realFeaturePermissions = {
  ...(await import('@/lib/feature-permissions/server')),
}
const realRoutingAuth = { ...(await import('@/lib/health/alert-routing-auth')) }
const realClickhouseConfig = {
  ...(await import('@/lib/api/clickhouse-config')),
}
const realServerEnv = { ...(await import('@/lib/api/server-env')) }
const realDelivery = { ...(await import('@/lib/insights/report-delivery')) }
const realSubscriptionStore = {
  ...(await import('@/lib/insights/report-subscription-store')),
}
const realWeeklyReport = { ...(await import('@/lib/insights/weekly-report')) }
const realLogger = { ...(await import('@chm/logger')) }

const REPORT = {
  summary: {
    weekStart: '2026-12-14',
    weekEnd: '2026-12-21',
    hostId: 0,
    hostLabel: 'localhost',
    period: 'weekly' as const,
  },
  html: '<html></html>',
  markdown: '# report',
}

// Per-test answers.
let gateResponse: Response | null = null
let owner: string | Response = ''
let signInRequired = false
let outcome: {
  channels: Record<string, boolean>
  channelConfigured: boolean
  delivered: boolean
} = { channels: {}, channelConfigured: false, delivered: false }

const authorize = mock(async () => gateResponse)
const resolveOwner = mock(async () => owner)
const requiresSignIn = mock(() => signInRequired)
const bridgeEnv = mock(() => undefined)
const getConfigs = mock(() => [
  { id: 0, host: 'http://localhost:8123', user: 'default', password: '' },
])
const buildReport = mock(async () => REPORT)
const deliver = mock(async () => outcome)
const recordDelivery = mock(async () => true)
const logError = mock(() => undefined)

mock.module('@/lib/feature-permissions/server', () => ({
  ...realFeaturePermissions,
  authorizeFeatureRequest: authorize,
}))
mock.module('@/lib/health/alert-routing-auth', () => ({
  ...realRoutingAuth,
  resolveConfigOwner: resolveOwner,
  requiresSignInForWrite: requiresSignIn,
}))
mock.module('@/lib/api/clickhouse-config', () => ({
  ...realClickhouseConfig,
  getClickHouseConfigsFromEnv: getConfigs,
}))
mock.module('@/lib/api/server-env', () => ({
  ...realServerEnv,
  bridgeClickHouseEnv: bridgeEnv,
}))
mock.module('@/lib/insights/report-delivery', () => ({
  ...realDelivery,
  deliverReport: deliver,
}))
mock.module('@/lib/insights/report-subscription-store', () => ({
  ...realSubscriptionStore,
  recordReportDelivery: recordDelivery,
}))
mock.module('@/lib/insights/weekly-report', () => ({
  ...realWeeklyReport,
  buildWeeklyReport: buildReport,
}))
mock.module('@chm/logger', () => ({ ...realLogger, error: logError }))

afterAll(() => {
  mock.module('@/lib/feature-permissions/server', () => ({
    ...realFeaturePermissions,
  }))
  mock.module('@/lib/health/alert-routing-auth', () => ({ ...realRoutingAuth }))
  mock.module('@/lib/api/clickhouse-config', () => ({
    ...realClickhouseConfig,
  }))
  mock.module('@/lib/api/server-env', () => ({ ...realServerEnv }))
  mock.module('@/lib/insights/report-delivery', () => ({ ...realDelivery }))
  mock.module('@/lib/insights/report-subscription-store', () => ({
    ...realSubscriptionStore,
  }))
  mock.module('@/lib/insights/weekly-report', () => ({ ...realWeeklyReport }))
  mock.module('@chm/logger', () => ({ ...realLogger }))
})

beforeEach(() => {
  gateResponse = null
  owner = ''
  signInRequired = false
  outcome = { channels: {}, channelConfigured: false, delivered: false }
  authorize.mockClear()
  resolveOwner.mockClear()
  requiresSignIn.mockClear()
  buildReport.mockClear()
  deliver.mockClear()
  deliver.mockImplementation(async () => outcome)
  recordDelivery.mockClear()
  logError.mockClear()
})

type PostHandler = (ctx: { request: Request }) => Promise<Response>

const { Route } = await import('./test-send')
const handler = (
  Route.options.server as unknown as { handlers: { POST: PostHandler } }
).handlers.POST

function post(body?: unknown): Request {
  return new Request('https://dash.example.com/api/v1/reports/test-send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

describe('POST /api/v1/reports/test-send', () => {
  test('an unauthenticated caller gets the gate 401 and nothing is delivered', async () => {
    gateResponse = Response.json({ error: 'nope' }, { status: 401 })

    const res = await handler({ request: post() })

    expect(res.status).toBe(401)
    expect(deliver).not.toHaveBeenCalled()
  })

  test('an unsigned write under Clerk auth is 401 and delivers nothing', async () => {
    signInRequired = true

    const res = await handler({ request: post() })

    expect(res.status).toBe(401)
    expect(deliver).not.toHaveBeenCalled()
  })

  test('an unconfigured host is 404', async () => {
    const res = await handler({ request: post({ host: 7 }) })

    expect(res.status).toBe(404)
    expect(deliver).not.toHaveBeenCalled()
  })

  test('no configured channel reports the documented shape and still attempts delivery once', async () => {
    const res = await handler({ request: post() })

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      success: boolean
      channelConfigured: boolean
      delivered: boolean
      channels: unknown
    }
    expect(body).toEqual({
      success: true,
      channelConfigured: false,
      delivered: false,
      channels: {},
    })
    expect(deliver).toHaveBeenCalledTimes(1)
  })

  test('one delivery per report with exactly one outcome per configured channel', async () => {
    owner = 'user_1'
    outcome = {
      channels: { webhook: true, email: false },
      channelConfigured: true,
      delivered: true,
    }

    const res = await handler({ request: post({ period: 'monthly' }) })

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      channelConfigured: boolean
      delivered: boolean
      channels: Record<string, boolean>
    }
    // deliverReport fans out per channel internally; the route must call it
    // exactly once per report and return every channel outcome unchanged.
    expect(deliver).toHaveBeenCalledTimes(1)
    expect(deliver).toHaveBeenCalledWith('user_1', REPORT)
    expect(Object.keys(body.channels)).toEqual(['webhook', 'email'])
    expect(body.channels).toEqual({ webhook: true, email: false })
    expect(body.channelConfigured).toBe(true)
    expect(body.delivered).toBe(true)
    expect(recordDelivery).toHaveBeenCalledTimes(1)
    expect(recordDelivery).toHaveBeenCalledWith(
      'user_1',
      'test webhook:ok email:fail'
    )
  })

  test('a delivery failure surfaces as the documented 500 and is logged', async () => {
    deliver.mockImplementationOnce(async () => {
      throw new Error('smtp down')
    })

    const res = await handler({ request: post() })

    expect(res.status).toBe(500)
    const body = (await res.json()) as { error: { message: string } }
    expect(body.error.message).toBe('smtp down')
    expect(logError).toHaveBeenCalledTimes(1)
    // No audit write when nothing was delivered.
    expect(recordDelivery).not.toHaveBeenCalled()
  })
})
