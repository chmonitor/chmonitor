import {
  applyInterval,
  buildTimeFilter,
  type ChartQueryBuilder,
} from '../types'
import { METRICS_PERMISSION } from './permissions'

export const memoryCharts: Record<string, ChartQueryBuilder> = {
  'memory-usage': ({ interval = 'toStartOfTenMinutes', lastHours = 24 }) => {
    const timeFilter = buildTimeFilter(lastHours)
    return {
      query: `
    SELECT ${applyInterval(interval, 'event_time')},
           avg(CurrentMetric_MemoryTracking) AS avg_memory,
           formatReadableSize(avg_memory) AS readable_avg_memory
    FROM merge('system', '^metric_log')
    ${timeFilter ? `WHERE ${timeFilter}` : ''}
    GROUP BY 1
    ORDER BY 1 ASC`,
      optional: true,
      tableCheck: 'system.metric_log',
      permission: METRICS_PERMISSION,
    }
  },

  // Memory breakdown (RSS decomposition): approximates where the root memory
  // tracker's bytes are going by subtracting the two biggest known background
  // consumers (mark/uncompressed/query caches, background merges/mutations)
  // from the total tracked memory; the remainder is attributed to
  // queries/other. Primary-key/index memory has no historical time series in
  // ClickHouse (system.parts is a live snapshot only), so it rides along as a
  // constant "current" value repeated across every bucket via a scalar
  // subquery wrapped in any() (required so it's valid alongside the GROUP BY).
  // Source is system.metric_log (CurrentMetric_* columns): these gauges are
  // not asynchronous metrics, so asynchronous_metric_log never has them.
  // CurrentMetric_MergesMutationsMemoryTracking is present from 23.8
  // (merges_memory = 0 before); the cache gauges (MarkCacheBytes,
  // UncompressedCacheBytes, QueryCacheBytes) only arrive in 25.6
  // (caches_memory = 0 before), per src/Common/CurrentMetrics.cpp at each tag.
  'memory-breakdown': ({
    interval = 'toStartOfTenMinutes',
    lastHours = 24,
  }) => {
    const timeFilter = buildTimeFilter(lastHours)
    const buildSql = (mergesExpr: string, cachesExpr: string) => `
    SELECT
      ${applyInterval(interval, 'event_time')},
      avg(CurrentMetric_MemoryTracking) AS total_memory,
      ${mergesExpr} AS merges_memory,
      ${cachesExpr} AS caches_memory,
      greatest(total_memory - merges_memory - caches_memory, 0) AS queries_memory,
      any((SELECT sum(primary_key_bytes_in_memory) FROM system.parts WHERE active)) AS primary_key_memory
    FROM merge('system', '^metric_log')
    ${timeFilter ? `WHERE ${timeFilter}` : ''}
    GROUP BY 1
    ORDER BY 1 ASC`
    const cacheGauges =
      'avg(CurrentMetric_MarkCacheBytes) + avg(CurrentMetric_UncompressedCacheBytes) + avg(CurrentMetric_QueryCacheBytes)'
    const current = buildSql(
      'avg(CurrentMetric_MergesMutationsMemoryTracking)',
      cacheGauges
    )
    return {
      query: current,
      sql: [
        {
          since: '1.0',
          sql: buildSql('toFloat64(0)', 'toFloat64(0)'),
        },
        {
          since: '23.8',
          sql: buildSql(
            'avg(CurrentMetric_MergesMutationsMemoryTracking)',
            'toFloat64(0)'
          ),
        },
        { since: '25.6', sql: current },
      ],
      optional: true,
      tableCheck: 'system.metric_log',
      permission: METRICS_PERMISSION,
    }
  },
}
