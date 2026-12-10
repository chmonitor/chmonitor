/**
 * PastReports — browse the weekly reports that were already generated and
 * stored for the selected host.
 *
 * The list endpoint returns metadata only (week, generated time, delivery
 * flag); each row links to the existing view endpoint for the full HTML report,
 * either opened inline ("View") or saved ("Download HTML"). This is the read
 * side of the weekly report feature: without it a stored report is write-only
 * once its email/Slack message is gone.
 */

import { DownloadIcon, FileTextIcon } from 'lucide-react'

import { useCallback, useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { apiFetch, useHostId } from '@/lib/swr'
import { formatRelativeTime } from '@/lib/utils/format-relative-time'

interface WeeklyReportMetadata {
  weekStart: string
  generatedAt: number
  delivered: boolean
}

interface WeeklyReportsResponse {
  hostId: number
  reports: WeeklyReportMetadata[]
}

export function PastReports() {
  const hostId = useHostId()
  const [reports, setReports] = useState<WeeklyReportMetadata[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    let cancelled = false
    setError(null)
    apiFetch(`/api/v1/insights/weekly-reports?host=${hostId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`)
        return (await res.json()) as WeeklyReportsResponse
      })
      .then((data) => {
        if (!cancelled) setReports(data.reports)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Failed to load reports')
        setReports([])
      })
    return () => {
      cancelled = true
    }
  }, [hostId])

  useEffect(() => load(), [load])

  const reportUrl = (weekStart: string) =>
    `/api/v1/insights/weekly-report?host=${hostId}&week=${encodeURIComponent(weekStart)}`

  let content: React.ReactNode
  if (reports === null) {
    content = (
      <div className="py-6 text-center text-xs text-muted-foreground">
        Loading past reports…
      </div>
    )
  } else if (error) {
    content = (
      <EmptyState
        variant="error"
        title="Couldn't load past reports"
        description={error}
        onRefresh={load}
        compact
      />
    )
  } else if (reports.length === 0) {
    content = (
      <EmptyState
        variant="no-data"
        title="No stored reports yet"
        description="Weekly reports are stored as they are generated, so past weeks show up here."
        compact
      />
    )
  } else {
    content = (
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Week</TableHead>
              <TableHead>Generated</TableHead>
              <TableHead>Delivery</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports.map((report) => (
              <TableRow key={report.weekStart}>
                <TableCell className="font-medium whitespace-nowrap">
                  {report.weekStart}
                </TableCell>
                <TableCell
                  className="whitespace-nowrap text-xs text-muted-foreground"
                  title={new Date(report.generatedAt).toLocaleString()}
                >
                  {formatRelativeTime(report.generatedAt)}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={report.delivered ? 'secondary' : 'outline'}
                    className="text-[11px] max-sm:text-xs"
                  >
                    {report.delivered ? 'Delivered' : 'Not delivered'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1.5"
                      nativeButton={false}
                      render={
                        <a
                          href={reportUrl(report.weekStart)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <FileTextIcon className="size-3.5" />
                          View
                        </a>
                      }
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1.5"
                      nativeButton={false}
                      render={
                        <a
                          href={reportUrl(report.weekStart)}
                          download={`weekly-report-${report.weekStart}.html`}
                        >
                          <DownloadIcon className="size-3.5" />
                          Download HTML
                        </a>
                      }
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    )
  }

  return (
    <section className="space-y-3 border-t pt-6">
      <div>
        <h3 className="text-sm font-medium">Past reports</h3>
        <p className="text-xs text-muted-foreground">
          Stored weekly reports for the selected host. View one in the browser
          or download its HTML.
        </p>
      </div>
      {content}
    </section>
  )
}
