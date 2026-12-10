/**
 * GET /api/v1/insights/weekly-reports route test.
 *
 * Proves the list endpoint returns metadata only (no HTML/summary payload) for
 * the seeded store, an empty list when D1 is unavailable (the store is
 * fail-open), rejects an invalid host, and keeps the same auth posture as the
 * view endpoint: the handler itself has no route-level gate (the /api/v1
 * middleware owns auth), so an anonymous request is answered, not rejected.
 */
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

interface WeeklyReportRecord {
  hostId: string
  weekStart: string
  summaryJson: string
  html: string
  delivered: boolean
  generatedAt: number
}

let stored: WeeklyReportRecord[] = []

const realStore = { ...(await import('@/lib/insights/weekly-report-store')) }
mock.module('@/lib/insights/weekly-report-store', () => ({
  ...realStore,
  listWeeklyReports: async (hostId: string, limit = 12) =>
    stored
      .filter((record) => record.hostId === hostId)
      .sort((a, b) => b.weekStart.localeCompare(a.weekStart))
      .slice(0, limit),
}))

// Restore the real module so this mock never leaks into other test files.
afterAll(() => {
  mock.module('@/lib/insights/weekly-report-store', () => ({ ...realStore }))
})

type GetHandler = (ctx: { request: Request }) => Promise<Response>

function getGetHandler(route: { options: { server?: unknown } }): GetHandler {
  const handlers = (route.options.server as { handlers?: { GET?: GetHandler } })
    ?.handlers
  const fn = handlers?.GET
  if (!fn) throw new Error('Route has no GET handler')
  return fn
}

const { Route } = await import('../weekly-reports')
const handler = getGetHandler(Route)

function get(query = ''): Promise<Response> {
  return handler({
    request: new Request(`http://x/api/v1/insights/weekly-reports${query}`),
  })
}

function record(over: Partial<WeeklyReportRecord> = {}): WeeklyReportRecord {
  return {
    hostId: '0',
    weekStart: '2026-12-07',
    summaryJson: '{"totalFindings":3}',
    html: '<!doctype html><p>report</p>',
    delivered: true,
    generatedAt: 1_000,
    ...over,
  }
}

beforeEach(() => {
  stored = []
})

describe('GET /api/v1/insights/weekly-reports', () => {
  test('lists metadata only for the requested host, newest first', async () => {
    stored = [
      record({ weekStart: '2026-11-30', generatedAt: 200 }),
      record({ weekStart: '2026-12-07', generatedAt: 300, delivered: false }),
      record({ hostId: '1', weekStart: '2026-12-07', generatedAt: 400 }),
    ]

    const res = await get('?host=0')

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      hostId: number
      reports: Array<Record<string, unknown>>
    }
    expect(body.hostId).toBe(0)
    expect(body.reports).toHaveLength(2)
    expect(body.reports[0]).toMatchObject({
      weekStart: '2026-12-07',
      generatedAt: 300,
      delivered: false,
    })
    // Metadata only: the HTML and summary stay behind the view endpoint.
    expect(Object.keys(body.reports[0]!).sort()).toEqual([
      'delivered',
      'generatedAt',
      'weekStart',
    ])
  })

  test('returns an empty list (200) when D1 is unavailable', async () => {
    stored = [] // the store degrades to [] with no D1 binding

    const res = await get('?host=0')

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      hostId: number
      reports: Array<Record<string, unknown>>
    }
    expect(body).toEqual({ hostId: 0, reports: [] })
  })

  test('rejects a host that is not a non-negative integer', async () => {
    for (const bad of ['abc', '1.5', '1abc', '-1']) {
      const res = await get(`?host=${bad}`)
      expect(res.status).toBe(400)
    }
  })

  test('has no route-level auth gate: an anonymous request is answered', async () => {
    // Same posture as GET /api/v1/insights/weekly-report: auth is owned by the
    // /api/v1 middleware per deployment (none self-hosted, Clerk public read in
    // cloud), so the handler must not hard-gate on its own.
    const res = await get('?host=0')
    expect(res.status).toBe(200)
  })
})
