import { createFileRoute } from '@tanstack/react-router'

import { Suspense } from 'react'
import { PageLayout } from '@/components/layout/query-page'
import { PageSkeleton } from '@/components/skeletons'
import { useUrlSearchParams } from '@/hooks/use-url-search-params'
import { pageOgHead } from '@/lib/og'
import { metricLogConfig } from '@/lib/query-config/system/metric-log'

function MetricLogPageContent() {
  const searchParams = useUrlSearchParams()

  // ?last_hours= overrides the default 1-hour lookback window.
  const tableSearchParams: Record<string, string> = {}
  const lastHours = searchParams.get('last_hours')
  if (lastHours?.trim()) {
    tableSearchParams.last_hours = lastHours.trim()
  }

  return (
    <PageLayout
      queryConfig={metricLogConfig}
      title="Metric Log"
      searchParams={tableSearchParams}
    />
  )
}

function MetricLogPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MetricLogPageContent />
    </Suspense>
  )
}

export const Route = createFileRoute('/(dashboard)/metric-log')({
  component: MetricLogPage,
  head: () => pageOgHead('metric-log'),
})
