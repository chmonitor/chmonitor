import { describe, expect, test } from 'bun:test'
import { BUILTIN_RULES } from '@/lib/alerting/builtin-rules'
import { systemCharts } from '@/lib/api/charts/system-charts'

function sqlOf(name: string, args: Record<string, unknown> = {}): string {
  const result = systemCharts[name](args as never)
  if (!('query' in result)) throw new Error(`${name} has no query`)
  return result.query
}

describe('keeper exception count (#4330)', () => {
  // error_log.value is a per-interval count, so max-min reads 0 for a steady rate.
  test('health card sums error_log.value', () => {
    const sql = sqlOf('health-keeper-exceptions-recent')
    expect(sql).toContain('sum(value)')
    expect(sql).not.toContain('min(value)')
  })

  test('keeper-unavailable alert sums error_log.value', () => {
    const rule = BUILTIN_RULES.find((r) => r.id === 'keeper-unavailable')
    expect(rule?.sql).toContain('sum(value)')
    expect(rule?.sql).not.toContain('min(value)')
  })
})

describe('disks-usage (#4331)', () => {
  test('averages the disk gauges without a UInt32 cast', () => {
    const sql = sqlOf('disks-usage')
    expect(sql).not.toContain('UInt32')
    expect(sql).not.toContain('sumMap')
    expect(sql).toContain("avgIf(value, metric = 'DiskUsed_default')")
    expect(sql).toContain("avgIf(value, metric = 'DiskAvailable_default')")
    expect(sql).toContain('as DiskUsed_default')
    expect(sql).toContain('as DiskAvailable_default')
  })
})

describe('memory-breakdown (#4332)', () => {
  test('current SQL reads CurrentMetric_* from metric_log, not asynchronous_metric_log', () => {
    const sql = sqlOf('memory-breakdown')
    expect(sql).toContain("merge('system', '^metric_log')")
    expect(sql).not.toContain('asynchronous_metric_log')
    for (const col of [
      'CurrentMetric_MemoryTracking',
      'CurrentMetric_MarkCacheBytes',
      'CurrentMetric_UncompressedCacheBytes',
      'CurrentMetric_QueryCacheBytes',
    ]) {
      expect(sql).toContain(`avg(${col})`)
    }
  })

  // Column availability per src/Common/CurrentMetrics.cpp at each release tag:
  // MergesMutationsMemoryTracking from 23.8, the three cache gauges from 25.6.
  // Before 25.6 the caches are asynchronous metrics (#4396).
  const variants = () => {
    const result = systemCharts['memory-breakdown']({} as never)
    if (!('sql' in result) || !Array.isArray(result.sql)) {
      throw new Error('expected versioned sql')
    }
    return result.sql
  }
  const CACHE = /CurrentMetric_(Mark|Uncompressed|Query)CacheBytes/
  const expectAsyncCaches = (sql: string) => {
    expect(sql).toContain("merge('system', '^asynchronous_metric_log')")
    for (const metric of [
      'MarkCacheBytes',
      'UncompressedCacheBytes',
      'QueryCacheBytes',
    ]) {
      expect(sql).toContain(`metric = '${metric}'`)
    }
    // Same buckets as the metric_log side: joined on the bucketed event_time.
    expect(sql).toContain('USING (event_time)')
  }

  const ASYNC_LOG = 'system.asynchronous_metric_log'

  test('before 23.8 neither merges nor cache gauges are read', () => {
    const [fallback, oldest] = variants()
    expect(oldest.since).toBe('1.0')
    expect(oldest.requires).toEqual([ASYNC_LOG])
    expect(oldest.sql).not.toContain(
      'CurrentMetric_MergesMutationsMemoryTracking'
    )
    expect(oldest.sql).not.toMatch(CACHE)
    expect(oldest.sql).toContain('caches_memory')
    expectAsyncCaches(oldest.sql)
    expect(fallback.since).toBe('1.0')
  })

  test('23.8 to 25.5 read merges, and caches from asynchronous_metric_log', () => {
    const [, , , middle] = variants()
    expect(middle.since).toBe('23.8')
    expect(middle.requires).toEqual([ASYNC_LOG])
    expect(middle.sql).toContain('CurrentMetric_MergesMutationsMemoryTracking')
    expect(middle.sql).not.toMatch(CACHE)
    expectAsyncCaches(middle.sql)
  })

  // Without system.asynchronous_metric_log the merge() over it fails with
  // Code 636, so every async variant has a caches = 0 fallback before it (#4411).
  test('each async variant has a caches = 0 fallback with the same since', () => {
    const all = variants()
    const asyncIdx = all.flatMap((v, i) => (v.requires ? [i] : []))
    expect(asyncIdx).toEqual([1, 3])
    for (const i of asyncIdx) {
      const fallback = all[i - 1]
      expect(fallback.since).toBe(all[i].since)
      expect(fallback.requires).toBeUndefined()
      expect(fallback.sql).not.toContain('asynchronous_metric_log')
      expect(fallback.sql).not.toMatch(CACHE)
      expect(fallback.sql).toContain('toFloat64(0) AS caches_memory')
    }
  })

  test('25.6 and later read the cache gauges', () => {
    const newest = variants()[4]
    expect(newest.requires).toBeUndefined()
    expect(newest.since).toBe('25.6')
    expect(newest.sql).toMatch(CACHE)
    expect(newest.sql).not.toContain('asynchronous_metric_log')
  })
})

describe('cpu-load-average (#4333)', () => {
  test('metric predicates are parenthesised before the time filter', () => {
    const sql = sqlOf('cpu-load-average', { lastHours: 24 })
    expect(sql).toMatch(
      /WHERE \(metric IN \([^)]*\)\s+OR metric LIKE 'OSUserTimeCPU%'\)\s+AND event_time/
    )
  })
})
