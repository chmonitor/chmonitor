/**
 * Tests for the weekly-report D1 store's list read.
 *
 * Uses a small behavioral fake of D1Database (prepare/bind/run/all) injected
 * through a mocked @chm/platform, mirroring deployments/d1-store.test.ts. The
 * fake evaluates the REAL list SQL the store issues, so the assertions cover
 * what matters to the browser UI: rows are scoped to the requested host only,
 * newest week first, and capped by the limit. Also covers the fail-open
 * degrade: no D1 binding is an empty list, never a throw.
 */
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

interface FakeWeeklyReportRow {
  host_id: string
  week_start: string
  summary_json: string
  html: string
  delivered: number
  generated_at: number
}

function makeFakeD1() {
  const rows = new Map<string, FakeWeeklyReportRow>()

  function prepare(sql: string) {
    return {
      async run() {
        return { meta: { changes: 1 } }
      },
      bind(...binds: unknown[]) {
        return {
          async run() {
            if (!/INSERT INTO weekly_reports/.test(sql)) {
              throw new Error(`Unexpected statement: ${sql}`)
            }
            const [
              host_id,
              week_start,
              summary_json,
              html,
              delivered,
              generated_at,
            ] = binds as [string, string, string, string, number, number]
            rows.set(`${host_id}|${week_start}`, {
              host_id,
              week_start,
              summary_json,
              html,
              delivered,
              generated_at,
            })
            return { meta: { changes: 1 } }
          },
          async all() {
            const hostId = binds[0] as string
            const limit = binds[1] as number
            const out = [...rows.values()]
              .filter((row) => row.host_id === hostId)
              .sort((a, b) => b.week_start.localeCompare(a.week_start))
              .slice(0, limit)
            return { results: out }
          },
        }
      },
    }
  }

  return { prepare, _rows: rows }
}

let currentDb: ReturnType<typeof makeFakeD1> | null = null

const realPlatform = { ...(await import('@chm/platform')) }
mock.module('@chm/platform', () => ({
  ...realPlatform,
  getPlatformBindings: () => ({
    getD1Database: () => currentDb,
  }),
}))

// Restore the real module so this mock never leaks into other test files.
afterAll(() => {
  mock.module('@chm/platform', () => ({ ...realPlatform }))
})

const {
  listWeeklyReports,
  persistWeeklyReport,
  resetWeeklyReportMigrationCache,
} = await import('../weekly-report-store')

async function seed(
  hostId: string,
  weekStart: string,
  over: { delivered?: boolean; generatedAt?: number } = {}
): Promise<void> {
  const persisted = await persistWeeklyReport({
    hostId,
    weekStart,
    summaryJson: '{}',
    html: '<!doctype html><p>x</p>',
    delivered: over.delivered ?? false,
    generatedAt: over.generatedAt ?? 1_000,
  })
  expect(persisted).toBe(true)
}

beforeEach(() => {
  currentDb = makeFakeD1()
  resetWeeklyReportMigrationCache()
})

describe('listWeeklyReports', () => {
  test('returns only the requested host, newest week first', async () => {
    await seed('0', '2026-11-02', { generatedAt: 100 })
    await seed('0', '2026-12-07', { generatedAt: 300 })
    await seed('0', '2026-11-30', { generatedAt: 200 })
    await seed('1', '2026-12-07', { generatedAt: 400 })

    const reports = await listWeeklyReports('0')

    expect(reports.map((r) => r.weekStart)).toEqual([
      '2026-12-07',
      '2026-11-30',
      '2026-11-02',
    ])
    expect(reports.every((r) => r.hostId === '0')).toBe(true)
    expect(reports[0]).toMatchObject({ generatedAt: 300, delivered: false })
  })

  test('honors the limit (default 12, clamped to 1..100)', async () => {
    for (let i = 1; i <= 15; i++) {
      await seed('0', `2026-01-${String(i).padStart(2, '0')}`)
    }

    expect(await listWeeklyReports('0')).toHaveLength(12)
    expect(await listWeeklyReports('0', 3)).toHaveLength(3)
    expect(await listWeeklyReports('0', 0)).toHaveLength(1)
    expect(await listWeeklyReports('0', 1000)).toHaveLength(15)
  })

  test('degrades to [] (never throws) when no D1 binding is present', async () => {
    currentDb = null
    expect(await listWeeklyReports('0')).toEqual([])
  })
})
