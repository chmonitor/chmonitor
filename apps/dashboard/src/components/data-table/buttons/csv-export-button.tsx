import { Download } from 'lucide-react'
import { toast } from 'sonner'
import type { Row, RowData, Table } from '@tanstack/react-table'

import { UTILITY_COLUMN_IDS } from '@/components/data-table/column-defs'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { downloadCsv, valueToCsv } from '@/lib/csv'

interface CsvExportButtonProps<TData extends RowData = RowData> {
  table: Table<TData>
  filename?: string
}

/** Visible data columns only: no utility columns, no columns the user hid. */
export function getExportColumns<TData extends RowData>(table: Table<TData>) {
  return table
    .getVisibleLeafColumns()
    .filter((col) => !UTILITY_COLUMN_IDS.has(col.id))
}

export function buildCsv<TData extends RowData>(
  table: Table<TData>,
  rows: Row<TData>[]
): string {
  const columns = getExportColumns(table)
  const csvRows = [columns.map((col) => valueToCsv(col.id)).join(',')]

  for (const row of rows) {
    csvRows.push(
      columns.map((col) => valueToCsv(row.getValue(col.id))).join(',')
    )
  }

  return csvRows.join('\n')
}

export const CsvExportButton = function CsvExportButton<
  TData extends RowData = RowData,
>({ table, filename = 'export' }: CsvExportButtonProps<TData>) {
  const handleExportCurrentPage = () => {
    const rows = table.getRowModel().rows

    if (rows.length === 0) {
      toast.error('No data to export')
      return
    }

    const csvContent = buildCsv(table, rows)

    const timestamp = new Date().toISOString().slice(0, 10)
    downloadCsv(csvContent, `${filename}-${timestamp}`)

    toast.success('Exported current page to CSV')
  }

  const handleExportAllData = () => {
    // Get all rows (not just current page) - this works for client-side data
    const allRows = table.getCoreRowModel().rows

    if (allRows.length === 0) {
      toast.error('No data to export')
      return
    }

    const csvContent = buildCsv(table, allRows)
    const timestamp = new Date().toISOString().slice(0, 10)
    downloadCsv(csvContent, `${filename}-all-${timestamp}`)

    toast.success(`Exported ${allRows.length} rows to CSV`)
  }

  const hasData = table.getRowModel().rows.length > 0

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-9 lg:size-8 pointer-coarse:size-9 pointer-coarse:lg:size-9 opacity-40 pointer-coarse:opacity-70 hover:opacity-100 focus-visible:opacity-100 transition-opacity rounded-full"
            aria-label="Export to CSV"
            title="Export to CSV"
            disabled={!hasData}
          />
        }
      >
        <Download className="size-3 sm:size-3" strokeWidth={2} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={handleExportCurrentPage}
          className="gap-2 cursor-pointer"
          disabled={!hasData}
        >
          <Download
            className="size-3.5 text-muted-foreground"
            strokeWidth={1.5}
          />
          <span>Current Page</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={handleExportAllData}
          className="gap-2 cursor-pointer"
          disabled={!hasData}
        >
          <Download
            className="size-3.5 text-muted-foreground"
            strokeWidth={1.5}
          />
          <span>All Data</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
