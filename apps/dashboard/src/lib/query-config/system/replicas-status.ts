import type { QueryConfig } from '@/types/query-config'

import { CLUSTER_FANOUT_SETTINGS } from '@/lib/cluster/fanout-settings'
import { ColumnFormat } from '@/types/column-format'

export type Row = {
  host: string
  readable_total_rows: string
  readable_total_bytes: string
  readable_primary_key_size: string
  readable_marks_bytes: string
  part_count: number
  last_modification_time: string
}

export const clustersReplicasStatusConfig: QueryConfig = {
  name: 'replicas-status',
  defaultView: 'auto',
  card: { primary: 'host' },
  description: 'Replica status for all tables in the cluster',
  sql: `
      SELECT
          hostName() AS host,

          sumIf(rows, active) AS total_rows,
          formatReadableQuantity(total_rows) AS readable_total_rows,
          (100 * total_rows / nullIf(max(total_rows) OVER (), 0)) AS pct_total_rows,

          sumIf(bytes, active) AS total_bytes,
          formatReadableSize(total_bytes) AS readable_total_bytes,
          (100 * total_bytes / nullIf(max(total_bytes) OVER (), 0)) AS pct_total_bytes,

          countDistinctIf(database, active) AS database_count,
          (100 * database_count / nullIf(max(database_count) OVER (), 0)) AS pct_database_count,

          countDistinctIf(database || table, active) AS table_count,
          (100 * table_count / nullIf(max(table_count) OVER (), 0)) AS pct_table_count,

          countIf(active) as active_part_count,
          (100 * active_part_count / nullIf(max(active_part_count) OVER (), 0)) AS pct_active_part_count,

          count() as all_part_count,
          (100 * all_part_count / nullIf(max(all_part_count) OVER (), 0)) AS pct_all_part_count,

          sumIf(primary_key_size, active) AS primary_key_size,
          formatReadableSize(primary_key_size) AS readable_primary_key_size,
          (100 * primary_key_size / nullIf(max(primary_key_size) OVER (), 0)) AS pct_primary_key_size,

          sumIf(marks_bytes, active) AS marks_bytes,
          formatReadableSize(marks_bytes) AS readable_marks_bytes,
          (100 * marks_bytes / nullIf(max(marks_bytes) OVER (), 0)) AS pct_marks_bytes,

          maxIf(modification_time, active) AS last_modification_time

      FROM clusterAllReplicas({cluster: String}, system.parts)
      GROUP BY host
      ORDER BY
          1 ASC,
          2 DESC
      ${CLUSTER_FANOUT_SETTINGS}
  `,
  columns: [
    'host',
    'readable_total_rows',
    'readable_total_bytes',
    'readable_primary_key_size',
    'readable_marks_bytes',
    'active_part_count',
    'all_part_count',
    'last_modification_time',
    'database_count',
    'table_count',
  ],
  columnFormats: {
    readable_total_rows: ColumnFormat.BackgroundBar,
    readable_total_bytes: ColumnFormat.BackgroundBar,
    readable_primary_key_size: ColumnFormat.BackgroundBar,
    readable_marks_bytes: ColumnFormat.BackgroundBar,
    active_part_count: ColumnFormat.BackgroundBar,
    all_part_count: ColumnFormat.BackgroundBar,
    database_count: ColumnFormat.BackgroundBar,
    table_count: ColumnFormat.BackgroundBar,
  },
}

export const replicaTablesConfig: QueryConfig = {
  name: 'count-in-replicas',
  description: 'Count across replicas for all tables in the cluster',
  sql: `
      SELECT
          hostName() AS host,

          sumIf(rows, active) AS total_rows,
          formatReadableQuantity(total_rows) AS readable_total_rows,
          (100 * total_rows / nullIf(max(total_rows) OVER (), 0)) AS pct_total_rows,

          sumIf(bytes, active) AS total_bytes,
          formatReadableSize(total_bytes) AS readable_total_bytes,
          (100 * total_bytes / nullIf(max(total_bytes) OVER (), 0)) AS pct_total_bytes,

          countDistinctIf(database, active) AS database_count,
          (100 * database_count / nullIf(max(database_count) OVER (), 0)) AS pct_database_count,

          countDistinctIf(database || table, active) AS table_count,
          (100 * table_count / nullIf(max(table_count) OVER (), 0)) AS pct_table_count,

          countIf(active) as active_part_count,
          (100 * active_part_count / nullIf(max(active_part_count) OVER (), 0)) AS pct_active_part_count,

          count() as all_part_count,
          (100 * all_part_count / nullIf(max(all_part_count) OVER (), 0)) AS pct_all_part_count,

          sumIf(primary_key_size, active) AS primary_key_size,
          formatReadableSize(primary_key_size) AS readable_primary_key_size,
          (100 * primary_key_size / nullIf(max(primary_key_size) OVER (), 0)) AS pct_primary_key_size,

          sumIf(marks_bytes, active) AS marks_bytes,
          formatReadableSize(marks_bytes) AS readable_marks_bytes,
          (100 * marks_bytes / nullIf(max(marks_bytes) OVER (), 0)) AS pct_marks_bytes,

          maxIf(modification_time, active) AS last_modification_time

      FROM clusterAllReplicas({cluster: String}, system.parts)
      GROUP BY 1
      ORDER BY
          1 ASC,
          2 DESC
      ${CLUSTER_FANOUT_SETTINGS}
  `,
  columns: [
    'host',
    'readable_total_rows',
    'readable_total_bytes',
    'readable_primary_key_size',
    'readable_marks_bytes',
    'active_part_count',
    'all_part_count',
    'last_modification_time',
    'database_count',
    'table_count',
  ],
  columnFormats: {
    readable_total_rows: ColumnFormat.BackgroundBar,
    readable_total_bytes: ColumnFormat.BackgroundBar,
    readable_primary_key_size: ColumnFormat.BackgroundBar,
    readable_marks_bytes: ColumnFormat.BackgroundBar,
    active_part_count: ColumnFormat.BackgroundBar,
    all_part_count: ColumnFormat.BackgroundBar,
    database_count: ColumnFormat.BackgroundBar,
    table_count: ColumnFormat.BackgroundBar,
  },
}
