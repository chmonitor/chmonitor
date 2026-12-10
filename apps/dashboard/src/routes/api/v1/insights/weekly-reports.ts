/**
 * Weekly Health Report list endpoint — GET /api/v1/insights/weekly-reports
 *
 * Lists the persisted weekly reports for a host so past weeks stay reachable
 * after the email/Slack delivery scrolls away. Metadata only (week, generated
 * time, delivery flag) — the HTML/summary payload stays behind the existing
 * view endpoint GET /api/v1/insights/weekly-report?week=...
 *
 * Query parameters:
 * - host (optional, default 0): host index to list reports for
 *
 * Reads the same `weekly_reports` D1 store as the view endpoint (fail-open:
 * an unavailable D1 or a read error is an empty list, never an error).
 *
 * Auth posture mirrors GET /api/v1/insights/weekly-report: it inherits the
 * deployment's auth posture (self-hosted `none`, cloud Clerk/public-read via
 * middleware) rather than hard-gating on Clerk, so self-hosted stays whole.
 */

import { createFileRoute } from '@tanstack/react-router'

import { error, generateRequestId } from '@chm/logger'
import { parseHostIdParam } from '@/lib/api/shared/validators/host-id'
import { listWeeklyReports } from '@/lib/insights/weekly-report-store'

export const Route = createFileRoute('/api/v1/insights/weekly-reports')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const requestId = generateRequestId()
        try {
          const params = new URL(request.url).searchParams

          const hostId = parseHostIdParam(params.get('host') ?? '0')
          if (!Number.isInteger(hostId) || hostId < 0) {
            return Response.json(
              {
                error: 'Invalid host parameter: must be a non-negative integer',
              },
              { status: 400, headers: { 'X-Request-ID': requestId } }
            )
          }

          const reports = await listWeeklyReports(String(hostId))

          return Response.json(
            {
              hostId,
              reports: reports.map((record) => ({
                weekStart: record.weekStart,
                generatedAt: record.generatedAt,
                delivered: record.delivered,
              })),
            },
            { headers: { 'X-Request-ID': requestId } }
          )
        } catch (err) {
          error(
            '[GET /api/v1/insights/weekly-reports] Unexpected error:',
            err,
            { requestId }
          )
          return Response.json(
            { error: err instanceof Error ? err.message : 'Unknown error' },
            { status: 500, headers: { 'X-Request-ID': requestId } }
          )
        }
      },
    },
  },
})
