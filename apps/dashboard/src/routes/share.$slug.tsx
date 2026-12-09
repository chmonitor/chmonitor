/**
 * /share/$slug - public, read-only view of a shared dashboard.
 *
 * Deliberately a top-level route (outside the `(dashboard)` pathless group)
 * so it renders without the sidebar, host switcher or FirstRunGate: a
 * visitor following a share link has no workspace and must not be asked to
 * create one. Data comes from the public share endpoint
 * (`routes/api/dashboards/share.$slug.ts`), which projects only
 * `{ name, layout }` and returns a generic 404 for an unknown OR revoked
 * slug. The layout is validated before it reaches the grid; a bad payload
 * shows an error state instead of crashing the page.
 *
 * Widgets keep their own data fetching (the plan's "no host queries beyond
 * what widgets already do"): with no `?host` in the URL `useHostId()` falls
 * back to host 0, exactly like any other page opened without a host param.
 */

import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'

import type { DashboardLayout } from '@/types/dashboard-layout'

import { Grid } from '@/components/dashboard/grid'
import { DashboardTimeRangeProvider } from '@/components/dashboard/time-range-context'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { validateImportedLayout } from '@/lib/dashboard-storage/validate-layout'
import { apiFetch } from '@/lib/swr/api-fetch'

const NOOP = () => {}

type SharedDashboard =
  | { status: 'ok'; name: string; layout: DashboardLayout }
  | { status: 'not-found' }

interface ShareApiResponse {
  data?: {
    dashboard?: {
      name?: unknown
      layout?: unknown
    }
  }
}

async function fetchSharedDashboard(slug: string): Promise<SharedDashboard> {
  const res = await apiFetch(
    `/api/dashboards/share/${encodeURIComponent(slug)}`
  )
  // The API does not distinguish "never existed" from "revoked" (by design),
  // so the viewer shows one message for both.
  if (res.status === 404) return { status: 'not-found' }
  if (!res.ok) {
    throw new Error(`Failed to load shared dashboard (${res.status})`)
  }

  const body = (await res.json().catch(() => ({}))) as ShareApiResponse
  const dashboard = body.data?.dashboard
  const validated = validateImportedLayout(dashboard?.layout)
  if (!validated.ok) {
    throw new Error(`Shared dashboard layout is invalid: ${validated.error}`)
  }

  return {
    status: 'ok',
    name:
      typeof dashboard?.name === 'string' && dashboard.name.trim()
        ? dashboard.name
        : 'Shared dashboard',
    layout: validated.layout,
  }
}

function SharedDashboardSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-[320px] w-full" />
      ))}
    </div>
  )
}

function SharedDashboardPage() {
  const { slug } = Route.useParams()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['shared-dashboard', slug],
    queryFn: () => fetchSharedDashboard(slug),
    staleTime: 60_000,
  })

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-[1600px] flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight">
          {data?.status === 'ok' ? data.name : 'Shared dashboard'}
        </h1>
        <Badge variant="secondary">Read-only</Badge>
      </header>

      {isLoading ? (
        <SharedDashboardSkeleton />
      ) : error ? (
        <EmptyState
          variant="error"
          title="Could not load this dashboard"
          description={
            error instanceof Error
              ? error.message
              : 'An unknown error occurred.'
          }
          action={{ label: 'Try again', onClick: () => void refetch() }}
        />
      ) : data?.status === 'not-found' ? (
        <EmptyState
          variant="no-results"
          title="Shared dashboard not found"
          description="This link is invalid or sharing was turned off."
        />
      ) : data?.status === 'ok' ? (
        data.layout.widgets.length === 0 ? (
          <EmptyState
            variant="no-data"
            title="This dashboard is empty"
            description="Its owner has not added any widgets yet."
          />
        ) : (
          <DashboardTimeRangeProvider>
            <Grid widgets={data.layout.widgets} mode="view" onChange={NOOP} />
          </DashboardTimeRangeProvider>
        )
      ) : null}
    </div>
  )
}

export const Route = createFileRoute('/share/$slug')({
  component: SharedDashboardPage,
  head: () => ({
    meta: [{ title: 'Shared dashboard — chmonitor' }],
  }),
})
