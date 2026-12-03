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
  // Source is system.metric_log (CurrentMetric_* columns).
  // CurrentMetric_MergesMutationsMemoryTracking is present from 23.8
  // (merges_memory = 0 before). The three cache gauges (MarkCacheBytes,
  // UncompressedCacheBytes, QueryCacheBytes) are CurrentMetrics only from
  // 25.6. Before that they are asynchronous metrics, so they live in
  // system.asynchronous_metric_log (metric, value) and are joined in on the
  // same time buckets. QueryCacheBytes may not exist on old versions; its
  // filter then matches no rows and adds 0.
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
    // Pre-25.6: same buckets as the metric_log query, caches from async metrics.
    // ifNotFinite turns the NaN of an absent metric into 0.
    const buildSqlWithAsyncCaches = (mergesExpr: string) => `
    SELECT
      event_time,
      total_memory,
      merges_memory,
      c.caches_memory AS caches_memory,
      greatest(total_memory - merges_memory - caches_memory, 0) AS queries_memory,
      primary_key_memory
    FROM (
      SELECT
        ${applyInterval(interval, 'event_time')},
        avg(CurrentMetric_MemoryTracking) AS total_memory,
        ${mergesExpr} AS merges_memory,
        any((SELECT sum(primary_key_bytes_in_memory) FROM system.parts WHERE active)) AS primary_key_memory
      FROM merge('system', '^metric_log')
      ${timeFilter ? `WHERE ${timeFilter}` : ''}
      GROUP BY 1
    ) AS m
    LEFT JOIN (
      SELECT
        ${applyInterval(interval, 'event_time')},
        ifNotFinite(avgIf(value, metric = 'MarkCacheBytes'), 0)
          + ifNotFinite(avgIf(value, metric = 'UncompressedCacheBytes'), 0)
          + ifNotFinite(avgIf(value, metric = 'QueryCacheBytes'), 0) AS caches_memory
      FROM merge('system', '^asynchronous_metric_log')
      WHERE metric IN ('MarkCacheBytes', 'UncompressedCacheBytes', 'QueryCacheBytes')
        ${timeFilter ? `AND ${timeFilter}` : ''}
      GROUP BY 1
    ) AS c USING (event_time)
    ORDER BY 1 ASC`
    const cacheGauges =
      'avg(CurrentMetric_MarkCacheBytes) + avg(CurrentMetric_UncompressedCacheBytes) + avg(CurrentMetric_QueryCacheBytes)'
    const current = buildSql(
      'avg(CurrentMetric_MergesMutationsMemoryTracking)',
      cacheGauges
    )
    const mergesGauge = 'avg(CurrentMetric_MergesMutationsMemoryTracking)'
    // Each pre-25.6 range has a fallback with caches = 0 first, then the
    // async-cache variant right after it. The selector takes the async one
    // only when system.asynchronous_metric_log exists (#4411).
    const ASYNC_LOG = 'system.asynchronous_metric_log'
    return {
      query: current,
      sql: [
        { since: '1.0', sql: buildSql('toFloat64(0)', 'toFloat64(0)') },
        {
          since: '1.0',
          sql: buildSqlWithAsyncCaches('toFloat64(0)'),
          requires: [ASYNC_LOG],
        },
        { since: '23.8', sql: buildSql(mergesGauge, 'toFloat64(0)') },
        {
          since: '23.8',
          sql: buildSqlWithAsyncCaches(mergesGauge),
          requires: [ASYNC_LOG],
        },
        { since: '25.6', sql: current },
      ],
      optional: true,
      tableCheck: 'system.metric_log',
      permission: METRICS_PERMISSION,
    }
  },
}
