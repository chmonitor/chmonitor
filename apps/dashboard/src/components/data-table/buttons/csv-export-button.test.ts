import type { ColumnDef } from '@tanstack/react-table'
import { createTable, getCoreRowModel } from '@tanstack/react-table'

import { buildCsv } from './csv-export-button'
import { describe, expect, test } from 'bun:test'

type Row = { name: string; secret: string; qid: string }

const columns: ColumnDef<Row>[] = [
  { id: '__expand', header: '' },
  { id: 'select', header: '' },
  { id: 'name', accessorKey: 'name' },
  { id: 'secret', accessorKey: 'secret' },
  { id: 'qid', accessorKey: 'qid' },
  { id: 'action', header: '' },
]

function makeTable(columnVisibility: Record<string, boolean>) {
  return createTable<Row>({
    data: [{ name: 'a', secret: 'hidden-value', qid: 'q1' }],
    columns,
    state: { columnVisibility },
    onStateChange: () => {},
    renderFallbackValue: null,
    getCoreRowModel: getCoreRowModel(),
  })
}

describe('buildCsv', () => {
  test('omits utility columns and columns the user hid', () => {
    const table = makeTable({ secret: false })
    const csv = buildCsv(table, table.getCoreRowModel().rows)
    expect(csv).toBe('name,qid\na,q1')
  })
})
