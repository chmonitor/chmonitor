import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { useEffect } from 'react'
import { PageSkeleton } from '@/components/skeletons'
import { pageOgHead } from '@/lib/og'
import { useHostId } from '@/lib/swr'
import { splitHref } from '@/lib/url/url-builder'

function TablesPage() {
  const navigate = useNavigate()
  const hostId = useHostId()

  useEffect(() => {
    navigate({
      ...splitHref(`/table?host=${hostId}&database=default`),
      replace: true,
    })
  }, [navigate, hostId])

  return <PageSkeleton />
}

export const Route = createFileRoute('/(dashboard)/tables')({
  component: TablesPage,
  head: () => pageOgHead('tables'),
})
