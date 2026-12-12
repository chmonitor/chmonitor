import {
  CopyIcon,
  EllipsisVerticalIcon,
  RotateCcwIcon,
  SortAscIcon,
  SortDescIcon,
} from 'lucide-react'
import type { Header } from '@tanstack/react-table'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { copyToClipboard } from '@/lib/utils/clipboard'

interface ColumnHeaderDropdownProps {
  header: Header<any, unknown>
}

export const ColumnHeaderDropdown = function ColumnHeaderDropdown({
  header,
}: ColumnHeaderDropdownProps) {
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)

  const column = header.column
  const canSort = column.getCanSort()
  // Read once per render: the table re-renders the header on a sort change, so
  // the menu content follows without a manual reopen.
  const sorted = column.getIsSorted()

  const handleSortAsc = (_e: React.MouseEvent) => {
    column.toggleSorting(false)
  }

  const handleSortDesc = (_e: React.MouseEvent) => {
    column.toggleSorting(true)
  }

  const handleResetSort = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    column.clearSorting()
  }

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const success = await copyToClipboard(column.id)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn(
              // Icon-only round-ish target: 28px for a mouse, 36px for a finger.
              'size-10 sm:size-7 pointer-coarse:size-9',
              // Hover does not exist on touch, and Tailwind v4 wraps a bare
              // `hover:` in `@media (hover: hover)` — so a resting `opacity-0`
              // is never raised on a coarse pointer and this trigger is present,
              // focusable, and invisible. Rest visible, hide only where a hover
              // does (same contract as components/cards/chart-action-classes.ts).
              'opacity-40 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-40 pointer-fine:group-focus-within:opacity-40',
              // `!` so a reveal wins over `pointer-fine:opacity-0`, whose position
              // in the compiled sheet is not guaranteed to come later.
              'hover:!opacity-100 focus-visible:!opacity-100 data-popup-open:!opacity-100',
              'transition'
            )}
            aria-label={`Column options for ${column.id}`}
          />
        }
      >
        <EllipsisVerticalIcon data-icon="inline-start" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-40">
        {canSort && (
          <>
            <DropdownMenuItem onClick={handleSortAsc}>
              <SortAscIcon className="mr-2 size-3.5" />A → Z
              {sorted === 'asc' && (
                <>
                  <span className="ml-auto text-xs" aria-hidden="true">
                    ✓
                  </span>
                  <span className="sr-only">active</span>
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleSortDesc}>
              <SortDescIcon className="mr-2 size-3.5" />Z → A
              {sorted === 'desc' && (
                <>
                  <span className="ml-auto text-xs" aria-hidden="true">
                    ✓
                  </span>
                  <span className="sr-only">active</span>
                </>
              )}
            </DropdownMenuItem>
          </>
        )}
        {(canSort || sorted) && (
          <DropdownMenuItem onClick={handleResetSort}>
            <RotateCcwIcon className="mr-2 size-3.5" />
            Reset sort
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={handleCopy}>
          <CopyIcon className="mr-2 size-3.5" />
          {copied ? 'Copied!' : 'Copy name'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
