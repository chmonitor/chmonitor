import type { QueryConfig } from '@/types/query-config'

import { ColumnFormat } from '@/types/column-format'

/**
 * system.metric_log is the historical sample of system.metrics: one row per
 * metric per collection interval (default 1s), so it grows fast and is often
 * disabled or rotated aggressively. optional + tableCheck keeps a server
 * without it on the standard empty/error state instead of a 500.
 *
 * Bounded window + LIMIT keep a raw read small enough for a Worker; the newest
 * rows first is what a "what happened recently" page wants.
 */
export const metricLogConfig: QueryConfig = {
  name: 'metric-log',
  description: 'Server metric history sampled over time from system.metric_log',
  docs: 'https://clickhouse.com/docs/en/operations/system-tables/metric_log',
  refreshInterval: 30_000,
  optional: true,
  tableCheck: 'system.metric_log',
  defaultParams: { last_hours: '1' },
  filterParamPresets: [
    { name: 'Last 1 hour', key: 'last_hours', value: '1' },
    { name: 'Last 6 hours', key: 'last_hours', value: '6' },
    { name: 'Last 24 hours', key: 'last_hours', value: '24' },
  ],
  sql: [
    {
      since: '23.1',
      sql: `SELECT event_time, metric, value, formatReadableQuantity(value) AS readable_value FROM system.metric_log WHERE event_time >= now() - INTERVAL {last_hours:UInt64} HOUR ORDER BY event_time DESC LIMIT 500`,
    },
    {
      since: '26.10',
      sql: `SELECT event_time, metrics AS metric, value, formatReadableQuantity(value) AS readable_value FROM system.metric_log WHERE event_time >= now() - INTERVAL {last_hours:UInt64} HOUR ORDER BY event_time DESC LIMIT 500`,
    },
  ],
  columns: ['event_time', 'metric', 'readable_value'],
  columnFormats: {
    metric: ColumnFormat.Code,
    readable_value: ColumnFormat.Code,
  },
}
