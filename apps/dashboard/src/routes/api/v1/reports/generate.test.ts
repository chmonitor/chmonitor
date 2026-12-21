/**
 * Route-level tests for POST /api/v1/reports/generate (#2790).
 *
 * The handler wires the feature gate, the PDF `data_export` capability, report
 * building, persistence and the PDF degradation path. The library pieces are
 * covered elsewhere; here every external module is mocked at the boundary and
 * the route's orchestration (status codes, call order, call counts) is
 * asserted. Mocks are process-global under `bun test`, so each is restored in
 * `afterAll`.
 */

import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

const realFeaturePermissions = {
  ...(await import('@/lib/feature-permissions/server')),
}
const realPlanCapability = {
  ...(await import('@/lib/billing/plan-capability')),
}
const realClickhouseConfig = {
  ...(await import('@/lib/api/clickhouse-config')),
}
const realServerEnv = { ...(await import('@/lib/api/server-env')) }
const realWeeklyReport = { ...(await import('@/lib/insights/weekly-report')) }
const realWeeklyReportStore = {
  ...(await import('@/lib/insights/weekly-report-store')),
}
const realReportPdf = { ...(await import('@/lib/insights/report-pdf')) }
const realLogger = { ...(await import('@chm/logger')) }

const REPORT = {
  summary: {
    weekStart: '2026-12-14',
    weekEnd: '2026-12-21',
    hostId: 0,
    hostLabel: 'localhost',
    period: 'weekly' as const,
  },
  html: '<html><body>report</body></html>',
  markdown: '# report',
}

// Per-test gate answers: null allows, a Response blocks.
let gateResponse: Response | null = null
let capabilityResponse: Response | null = null

const authorize = mock(async () => gateResponse)
const requireCapability = mock(async () => capabilityResponse)
const bridgeEnv = mock(() => undefined)
const getConfigs = mock(() => [
  { id: 0, host: 'http://localhost:8123', user: 'default', password: '' },
])
const buildReport = mock(async () => REPORT)
const persistReport = mock(async () => true)
const renderPdf = mock(async (): Promise<Uint8Array | null> => null)
const logError = mock(() => undefined)

mock.module('@/lib/feature-permissions/server', () => ({
  ...realFeaturePermissions,
  authorizeFeatureRequest: authorize,
}))
mock.module('@/lib/billing/plan-capability', () => ({
  ...realPlanCapability,
  requirePlanCapability: requireCapability,
}))
mock.module('@/lib/api/clickhouse-config', () => ({
  ...realClickhouseConfig,
  getClickHouseConfigsFromEnv: getConfigs,
}))
mock.module('@/lib/api/server-env', () => ({
  ...realServerEnv,
  bridgeClickHouseEnv: bridgeEnv,
}))
mock.module('@/lib/insights/weekly-report', () => ({
  ...realWeeklyReport,
  buildWeeklyReport: buildReport,
}))
mock.module('@/lib/insights/weekly-report-store', () => ({
  ...realWeeklyReportStore,
  persistWeeklyReport: persistReport,
}))
mock.module('@/lib/insights/report-pdf', () => ({
  ...realReportPdf,
  renderReportPdf: renderPdf,
}))
mock.module('@chm/logger', () => ({ ...realLogger, error: logError }))

afterAll(() => {
  mock.module('@/lib/feature-permissions/server', () => ({
    ...realFeaturePermissions,
  }))
  mock.module('@/lib/billing/plan-capability', () => ({
    ...realPlanCapability,
  }))
  mock.module('@/lib/api/clickhouse-config', () => ({
    ...realClickhouseConfig,
  }))
  mock.module('@/lib/api/server-env', () => ({ ...realServerEnv }))
  mock.module('@/lib/insights/weekly-report', () => ({ ...realWeeklyReport }))
  mock.module('@/lib/insights/weekly-report-store', () => ({
    ...realWeeklyReportStore,
  }))
  mock.module('@/lib/insights/report-pdf', () => ({ ...realReportPdf }))
  mock.module('@chm/logger', () => ({ ...realLogger }))
})

beforeEach(() => {
  gateResponse = null
  capabilityResponse = null
  authorize.mockClear()
  requireCapability.mockClear()
  buildReport.mockClear()
  persistReport.mockClear()
  renderPdf.mockClear()
  renderPdf.mockImplementation(async () => null)
  logError.mockClear()
})

type PostHandler = (ctx: { request: Request }) => Promise<Response>

const { Route } = await import('./generate')
const handler = (
  Route.options.server as unknown as { handlers: { POST: PostHandler } }
).handlers.POST

function post(body?: unknown): Request {
  return new Request('https://dash.example.com/api/v1/reports/generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

describe('POST /api/v1/reports/generate', () => {
  test('an unauthenticated caller gets the gate 401 and nothing is built', async () => {
    gateResponse = Response.json(
      { error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sign in' } },
      { status: 401, headers: { 'www-authenticate': 'Bearer' } }
    )

    const res = await handler({ request: post() })

    expect(res.status).toBe(401)
    expect(buildReport).not.toHaveBeenCalled()
    expect(persistReport).not.toHaveBeenCalled()
  })

  test('asks the gate for the insights read permission', async () => {
    await handler({ request: post() })

    expect(authorize).toHaveBeenCalledWith(
      {
        feature: 'insights',
        defaultAccess: 'authenticated',
        operation: 'read',
      },
      expect.any(Request)
    )
  })

  test('HTML generation is never plan-gated', async () => {
    await handler({ request: post() })

    expect(requireCapability).not.toHaveBeenCalled()
  })

  test('PDF export without the data_export capability is 402 and builds nothing', async () => {
    capabilityResponse = Response.json(
      { error: { code: 'plan_capability_required', message: 'Upgrade' } },
      { status: 402 }
    )

    const res = await handler({ request: post({ format: 'pdf' }) })

    expect(res.status).toBe(402)
    expect(requireCapability).toHaveBeenCalledWith(
      'data_export',
      expect.any(Request)
    )
    expect(buildReport).not.toHaveBeenCalled()
  })

  test('happy path returns summary + html and persists the report once', async () => {
    const res = await handler({ request: post({ host: 0 }) })

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      success: boolean
      summary: unknown
      html: string
    }
    expect(body.success).toBe(true)
    expect(body.summary).toEqual(REPORT.summary)
    expect(body.html).toBe(REPORT.html)
    expect(buildReport).toHaveBeenCalledTimes(1)
    expect(persistReport).toHaveBeenCalledTimes(1)
    expect(persistReport).toHaveBeenCalledWith(
      expect.objectContaining({
        hostId: '0',
        html: REPORT.html,
        delivered: false,
      })
    )
  })

  test('PDF happy path returns a PDF attachment', async () => {
    renderPdf.mockImplementation(async () => new Uint8Array([37, 80, 68, 70]))

    const res = await handler({ request: post({ format: 'pdf' }) })

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/pdf')
    expect(res.headers.get('content-disposition')).toContain(
      'attachment; filename="report-'
    )
    expect(renderPdf).toHaveBeenCalledTimes(1)
  })

  test('an unavailable PDF render degrades to HTML with the X-Report-PDF header', async () => {
    const res = await handler({ request: post({ format: 'pdf' }) })

    expect(res.status).toBe(200)
    expect(res.headers.get('x-report-pdf')).toBe('unavailable')
    const body = (await res.json()) as { html: string }
    expect(body.html).toBe(REPORT.html)
  })

  test('an unconfigured host is 404', async () => {
    const res = await handler({ request: post({ host: 7 }) })

    expect(res.status).toBe(404)
    expect(buildReport).not.toHaveBeenCalled()
  })

  test('a generation failure is a 500 and is logged', async () => {
    buildReport.mockImplementationOnce(async () => {
      throw new Error('boom')
    })

    const res = await handler({ request: post() })

    expect(res.status).toBe(500)
    const body = (await res.json()) as { error: { message: string } }
    expect(body.error.message).toBe('boom')
    expect(logError).toHaveBeenCalledTimes(1)
  })
})
