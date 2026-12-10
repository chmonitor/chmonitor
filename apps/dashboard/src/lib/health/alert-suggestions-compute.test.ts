/**
 * Tests for the I/O orchestrator behind the alert-suggestion engine.
 *
 * These lock the two cost properties the panel depends on, as CALL COUNTS:
 * one batched metric probe per host instead of one per catalog metric (with a
 * per-metric fallback when the batch fails), and bounded-concurrency host
 * evaluation that still returns suggestions in host order. A test that only
 * checked "a suggestion exists" would pass against the old serial code.
 */

import type { ClickHouseConfig } from '@chm/clickhouse-client'

import { METRIC_CATALOG } from './rule-builder-schema'
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

interface FetchArgs {
  query: string
  hostId: number
}

interface FetchResult {
  data: unknown
  error?: { message: string } | null
}

const fetchCalls: FetchArgs[] = []
let hosts: ClickHouseConfig[] = []
let fetchImpl: (args: FetchArgs) => Promise<FetchResult> = async () => ({
  data: [],
})

const realClickhouseClient = { ...(await import('@chm/clickhouse-client')) }
mock.module('@chm/clickhouse-client', () => ({
  ...realClickhouseClient,
  fetchData: (args: FetchArgs) => {
    fetchCalls.push(args)
    return fetchImpl(args)
  },
  getClickHouseConfigs: () => hosts,
}))

const realCapabilityCache = { ...(await import('./capability-cache')) }
let existingTables: Set<string> | null = null
mock.module('./capability-cache', () => ({
  ...realCapabilityCache,
  getExistingTables: async () => existingTables,
}))

mock.module('./custom-rules-store', () => ({
  listCustomRules: async () => [],
}))
mock.module('./alert-suggestion-dismissals-store', () => ({
  listDismissedSuggestionKeys: async () => new Set<string>(),
}))
mock.module('@/lib/insights/baseline-store', () => ({
  listBaselines: async () => [],
}))
mock.module('@/lib/insights/store/resolve-store', () => ({
  resolveInsightsStore: async () => ({ list: async () => [] }),
}))

afterAll(async () => {
  mock.module('@chm/clickhouse-client', () => ({ ...realClickhouseClient }))
  mock.module('./capability-cache', () => ({ ...realCapabilityCache }))
  const [customRules, dismissals, baselines, resolveStore] = await Promise.all([
    import('./custom-rules-store'),
    import('./alert-suggestion-dismissals-store'),
    import('@/lib/insights/baseline-store'),
    import('@/lib/insights/store/resolve-store'),
  ])
  mock.module('./custom-rules-store', () => ({ ...customRules }))
  mock.module('./alert-suggestion-dismissals-store', () => ({ ...dismissals }))
  mock.module('@/lib/insights/baseline-store', () => ({ ...baselines }))
  mock.module('@/lib/insights/store/resolve-store', () => ({ ...resolveStore }))
})

const { computeAlertSuggestions } = await import('./alert-suggestions-compute')

const CATALOG_SQLS = new Set<string>(
  Object.values(METRIC_CATALOG).map((entry) => entry.sql)
)
const CATALOG_COUNT = Object.keys(METRIC_CATALOG).length

/** The metric batch is the only statement built with `UNION ALL`. */
const isMetricBatch = (sql: string) => sql.includes('UNION ALL')
const batchCalls = () => fetchCalls.filter((call) => isMetricBatch(call.query))
/** Exact catalog SQL means the per-metric fallback ran. */
const perMetricCalls = () =>
  fetchCalls.filter((call) => CATALOG_SQLS.has(call.query))

function hostConfig(id: number): ClickHouseConfig {
  return {
    id,
    host: `http://host-${id}:8123`,
    user: 'default',
    password: '',
    customName: `ch-${id}`,
  }
}

beforeEach(() => {
  fetchCalls.length = 0
  hosts = [hostConfig(0)]
  existingTables = null
  fetchImpl = async (args) => {
    if (isMetricBatch(args.query)) {
      return { data: [{ metric: 'running-queries', value: 100 }] }
    }
    if (CATALOG_SQLS.has(args.query)) return { data: [{ v: 0 }] }
    // Cluster-shape probe.
    return { data: [{ replicated_tables: 0, disks: 1 }] }
  }
})

describe('computeAlertSuggestions probes', () => {
  test('batches catalog probes into one call per host', async () => {
    const suggestions = await computeAlertSuggestions('owner-batch', {
      force: true,
    })

    expect(batchCalls()).toHaveLength(1)
    expect(perMetricCalls()).toHaveLength(0)
    // One metric batch + one cluster-shape probe.
    expect(fetchCalls).toHaveLength(2)

    const running = suggestions.find((s) => s.metric === 'running-queries')
    expect(running?.source).toBe('near-threshold')
    expect(running?.currentValue).toBe(100)
  })

  test('falls back to per-metric probes when the batch rejects', async () => {
    fetchImpl = async (args) => {
      if (isMetricBatch(args.query)) throw new Error('union failed')
      if (args.query === METRIC_CATALOG['running-queries'].sql) {
        return { data: [{ v: 80 }] }
      }
      if (CATALOG_SQLS.has(args.query)) return { data: [{ v: 0 }] }
      return { data: [{ replicated_tables: 0, disks: 1 }] }
    }

    const suggestions = await computeAlertSuggestions('owner-fallback', {
      force: true,
    })

    expect(batchCalls()).toHaveLength(1)
    expect(perMetricCalls()).toHaveLength(CATALOG_COUNT)

    // The probe that did return still feeds the scorer.
    const running = suggestions.find((s) => s.metric === 'running-queries')
    expect(running?.currentValue).toBe(80)
  })

  test('evaluates hosts concurrently and keeps suggestion order', async () => {
    hosts = [hostConfig(2), hostConfig(0), hostConfig(1)]
    // Count HOSTS in flight, not fetches: one host already runs its cluster
    // and metric probes together, so a raw fetch count > 1 would pass on the
    // old serial host loop too.
    const activeHosts = new Map<number, number>()
    let maxHostsInFlight = 0
    fetchImpl = async (args) => {
      activeHosts.set(args.hostId, (activeHosts.get(args.hostId) ?? 0) + 1)
      maxHostsInFlight = Math.max(
        maxHostsInFlight,
        [...activeHosts.values()].filter((n) => n > 0).length
      )
      await new Promise((resolve) => setTimeout(resolve, 10))
      activeHosts.set(args.hostId, activeHosts.get(args.hostId)! - 1)
      if (isMetricBatch(args.query)) {
        return {
          data: [{ metric: 'running-queries', value: 100 + args.hostId }],
        }
      }
      return { data: [{ replicated_tables: 0, disks: 1 }] }
    }

    const suggestions = await computeAlertSuggestions('owner-order', {
      force: true,
    })

    expect(maxHostsInFlight).toBeGreaterThan(1)
    expect(
      suggestions
        .filter((s) => s.metric === 'running-queries')
        .map((s) => s.hostId)
    ).toEqual([2, 0, 1])
  })
})
