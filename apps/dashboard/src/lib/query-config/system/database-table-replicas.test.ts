import { tablesListConfig } from './database-table'
import {
  clustersReplicasStatusConfig,
  replicaTablesConfig,
} from './replicas-status'
import { describe, expect, test } from 'bun:test'
import { tablesListDeclarative } from '@/lib/query-config/declarative/catalog/system/database-table'
import { clustersReplicasStatusDeclarative } from '@/lib/query-config/declarative/catalog/system/replicas-status'

const sqlText = (c: { sql: unknown }) => String(c.sql)

describe.each([
  ['tables-list', tablesListConfig],
  ['tables-list (declarative)', tablesListDeclarative],
])('%s', (_n, cfg) => {
  test('avg_part_size is bytes per part, not per row', () => {
    const s = sqlText(cfg)
    expect(s).toContain(
      'sum(bytes_on_disk) / nullIf(count(), 0) as avg_part_size'
    )
  })

  test('compr_rate is uncompressed / compressed, guarded against zero', () => {
    expect(sqlText(cfg)).toContain(
      'round(uncompressed / nullIf(compressed, 0), 2) as compr_rate'
    )
  })
})

describe.each([
  ['replicas-status', clustersReplicasStatusConfig],
  ['count-in-replicas', replicaTablesConfig],
  ['replicas-status (declarative)', clustersReplicasStatusDeclarative],
])('%s', (_n, cfg) => {
  test('all_part_count sees inactive parts (no WHERE active)', () => {
    expect(sqlText(cfg)).not.toMatch(/WHERE\s+active/i)
    expect(sqlText(cfg)).toContain('count() as all_part_count')
  })

  test('size columns stay active-only', () => {
    const s = sqlText(cfg)
    for (const c of ['rows', 'bytes', 'primary_key_size', 'marks_bytes']) {
      expect(s).toContain(`sumIf(${c}, active)`)
    }
  })
})
