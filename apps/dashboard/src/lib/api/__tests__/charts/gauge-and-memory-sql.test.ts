import { describe, expect, test } from 'bun:test'
import { connectionCharts } from '@/lib/api/charts/connection-charts'
import { mergeCharts } from '@/lib/api/charts/merge-charts'
import { mergesCharts } from '@/lib/api/charts/system/merges'
import { zookeeperCharts } from '@/lib/api/charts/zookeeper-charts'

type Built = {
  query?: string
  queries?: { key: string; query: string }[]
  sql?: { since: string; sql: string }[]
}

const sqlOf = (b: unknown): string[] => {
  const r = b as Built
  return [
    ...(r.query ? [r.query] : []),
    ...(r.queries ?? []).map((q) => q.query),
    ...(r.sql ?? []).map((s) => s.sql),
  ]
}

describe('summary cards total memory', () => {
  const cases: [string, () => unknown][] = [
    [
      'summary-used-by-running-queries',
      () => mergesCharts['summary-used-by-running-queries']({}),
    ],
    ['summary-used-by-merges', () => mergeCharts['summary-used-by-merges']({})],
  ]

  test.each(cases)('%s reads a memory limit, not used memory', (_n, build) => {
    const q = ((build() as Built).queries ?? []).find(
      (x) => x.key === 'totalMem'
    )?.query
    expect(q).toBeDefined()
    // CGroupMemoryUsed sorts before OSMemoryTotal and used to win as "total".
    expect(q).not.toContain('CGroupMemoryUsed')
    expect(q).toContain('CGroupMemoryTotal')
    expect(q).toContain('OSMemoryTotal')
  })
})

describe('gauge charts do not scale with bucket width', () => {
  const builders = [
    ...Object.values(connectionCharts),
    zookeeperCharts['zookeeper-requests'],
  ]

  test('no SUM over a CurrentMetric_* gauge', () => {
    for (const b of builders) {
      for (const q of sqlOf(b({}))) {
        expect(q).not.toMatch(/SUM\(\s*CurrentMetric_/i)
      }
    }
  })

  test('connections-pool averages the gauges', () => {
    const [q] = sqlOf(connectionCharts['connections-pool']({}))
    expect(q).toMatch(/avg\(CurrentMetric_TCPConnection\)/)
  })
})
