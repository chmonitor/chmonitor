import { RefreshCw } from 'lucide-react'

import type { RefreshEventDetail, RefreshReason } from '@/lib/query/provider'

import { useRefreshTimer } from './hooks'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAppContext } from '@/lib/context/app-context'
import { formatReadableSecondDuration } from '@/lib/format-readable'
import { cn } from '@/lib/utils'

const SECOND = 1000
const MINUTE = 60 * SECOND

/**
 * Ask the QueryProvider to revalidate. The reason decides the scope: `timer`
 * only refreshes queries that declare no cadence of their own, `manual`
 * refreshes everything.
 */
function dispatchRefresh(reason: RefreshReason) {
  window.dispatchEvent(
    new CustomEvent<RefreshEventDetail>('swr:revalidate', {
      detail: { reason },
    })
  )
}

export const RefreshCountdown = function RefreshCountdown() {
  const { reloadInterval, setReloadInterval } = useAppContext()
  const [isRefreshing, setIsRefreshing] = useState(false)

  const { remaining, reset } = useRefreshTimer({
    interval: reloadInterval ?? undefined,
    enabled: reloadInterval != null,
    onRefresh: () => {
      setIsRefreshing(true)
      dispatchRefresh('timer')
      setTimeout(() => setIsRefreshing(false), 1000)
    },
  })

  const handleRefresh = () => {
    setIsRefreshing(true)
    dispatchRefresh('manual')
    setTimeout(() => {
      setIsRefreshing(false)
      reset()
    }, 1000)
  }

  const handleSetReloadInterval = (interval: number | null) => {
    setReloadInterval(interval)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              'h-8 min-h-11 min-w-11 shrink-0 gap-1.5 px-2 text-xs font-normal lg:min-h-8 lg:min-w-8',
              isRefreshing && 'animate-pulse'
            )}
            aria-label={`Auto refresh ${reloadInterval ? `in ${formatReadableSecondDuration(remaining)}` : 'disabled'}. Click to change.`}
          />
        }
      >
        <RefreshCw
          className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')}
          aria-hidden="true"
        />
        <span className="hidden font-mono text-muted-foreground tabular-nums lg:inline">
          {reloadInterval ? formatReadableSecondDuration(remaining) : 'Off'}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onClick={handleRefresh}>Refresh now</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => handleSetReloadInterval(30 * SECOND)}>
          30 seconds
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleSetReloadInterval(1 * MINUTE)}>
          1 minute
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleSetReloadInterval(2 * MINUTE)}>
          2 minutes
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleSetReloadInterval(5 * MINUTE)}>
          5 minutes
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => handleSetReloadInterval(null)}>
          Disable auto-refresh
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
