/**
 * Plan 188: the Active Alerts snapshot must keep its per-rule error isolation
 * and its exact findings while the scalar rules ride one batched statement per
 * host and hosts are evaluated with bounded concurrency.
 *
 * Every test uses unique host ids: the capability cache is module state with a
 * 10-minute TTL, so a shared id would let one test's probe answer another's.
 */

import { afterAll, describe, expect, mock, test } from 'bun:test'

interface Call {
  query: string
  hostId?: number
  clickhouse_settings?: Record<string, unknown>
}

const calls: Call[] = []
const hosts: Array<{ id: number; host: string; customName?: string }> = []
const probeTables: string[] = []
let rejectWhen: (query: string) => boolean = () => false
let rowFor: (query: string) => Record<string, unknown> = () => ({})
let delayMs = 0
let inFlight = 0
let peak = 0

const realModule = { ...(await import('@chm/clickhouse-client')) }

mock.module('@chm/clickhouse-client', () => ({
  ...realModule,
  fetchData: async (args: Call) => {
    calls.push(args)
    inFlight++
    peak = Math.max(peak, inFlight)
    try {
      if (delayMs > 0)
        await new Promise((resolve) => setTimeout(resolve, delayMs))
      if (args.query.includes("'table' AS kind")) {
        return {
          data: probeTables.map((name) => ({ kind: 'table', name })),
          metadata: {},
          error: undefined,
        }
      }
      if (rejectWhen(args.query)) throw new Error('boom')
      return { data: [rowFor(args.query)], metadata: {}, error: undefined }
    } finally {
      inFlight--
    }
  },
  getClickHouseConfigs: () => hosts,
}))

afterAll(() => {
  mock.module('@chm/clickhouse-client', () => ({ ...realModule }))
})

const { getCurrentFindings } = await import('./current-findings')
const { BUILTIN_RULES } = await import('@/lib/alerting/builtin-rules')
const { HOST_SWEEP_CONCURRENCY } = await import('./server-sweep')

function ruleSql(id: string): string {
  return BUILTIN_RULES.find((r) => r.id === id)!.sql!.trim()
}

function reset(hostIds: number[], tables: string[]): void {
  calls.length = 0
  hosts.length = 0
  for (const id of hostIds) {
    hosts.push({ id, host: `http://h${id}:8123`, customName: `h${id}` })
  }
  probeTables.length = 0
  probeTables.push(...tables)
  rejectWhen = () => false
  rowFor = () => ({})
  delayMs = 0
  inFlight = 0
  peak = 0
}

const isProbe = (call: Call) => call.query.includes("'table' AS kind")
const isBatch = (call: Call) => call.query.includes('AS rule_id')
const ruleCalls = () => calls.filter((call) => !isProbe(call))

describe('getCurrentFindings error isolation', () => {
  test('a failing rule query does not hide the other findings', async () => {
    reset([4301], ['system.parts'])
    const partsPressureSql = ruleSql('parts-pressure')
    rejectWhen = (query) => query.includes(partsPressureSql)
    rowFor = (query) =>
      query.includes("'table' AS kind") ? {} : { flagged_count: '5' }

    const findings = await getCurrentFindings({ hostId: 4301 })

    expect(
      findings.some(
        (f) => f.ruleId === 'ttl-partition-health' && f.severity === 'critical'
      )
    ).toBe(true)
  })
})

describe('getCurrentFindings batching', () => {
  test('issues one batched query for the scalar rules on a host', async () => {
    // system.query_log gates exactly three batchable rules open:
    // query-timeout, rejected-inserts and the always-on long-running-queries.
    reset([4302], ['system.query_log'])

    await getCurrentFindings({ hostId: 4302 })

    expect(ruleCalls()).toHaveLength(1)
    const [batch] = ruleCalls()
    expect(isBatch(batch!)).toBe(true)
    expect(batch!.query).toContain("'query-timeout'")
    expect(batch!.query).toContain("'rejected-inserts'")
    expect(batch!.query).toContain("'long-running-queries'")
    expect(batch!.clickhouse_settings).toEqual({ readonly: '1' })
  })

  test('falls back to one query per rule when the batch fails, keeping findings', async () => {
    reset([4303], ['system.query_log'])
    rejectWhen = (query) => isBatch({ query })
    rowFor = (query) =>
      query.includes("'table' AS kind") ? {} : { timeout_count: '99' }

    const findings = await getCurrentFindings({ hostId: 4303 })

    const batchAttempts = ruleCalls().filter(isBatch)
    const fallbacks = ruleCalls().filter((call) => !isBatch(call))
    expect(batchAttempts).toHaveLength(1)
    expect(fallbacks).toHaveLength(3)
    // The fallback still reports the rule whose query returns a firing value.
    expect(findings.some((f) => f.ruleId === 'query-timeout')).toBe(true)
    // ... and the per-rule fallbacks carry each rule's own settings posture.
    expect(
      fallbacks.every((call) => call.clickhouse_settings?.readonly === '1')
    ).toBe(true)
  })
})

describe('getCurrentFindings host concurrency', () => {
  test('evaluates hosts with bounded concurrency and keeps every result', async () => {
    const hostIds = [4311, 4312, 4313, 4314]
    reset(hostIds, [])
    delayMs = 10
    rowFor = () => ({ rule_id: 'long-running-queries', value: '1000' })

    const findings = await getCurrentFindings()

    expect(peak).toBeLessThanOrEqual(HOST_SWEEP_CONCURRENCY)
    expect(peak).toBeGreaterThan(1)
    // Every host still reports, in configured host order.
    expect(findings.map((f) => f.hostId)).toEqual(hostIds)
    expect(findings.every((f) => f.ruleId === 'long-running-queries')).toBe(
      true
    )
  })
})
