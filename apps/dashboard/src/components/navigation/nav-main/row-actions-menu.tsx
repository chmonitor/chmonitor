import { ArrowDown, ArrowUp, EyeOff, MoreHorizontal, Pin } from 'lucide-react'

import { useHideMenuItem } from './hide-button'
import { rightEdge } from './right-edge-slots'
import { createContext, useContext } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  useIsFavorite,
  useMoveFavorite,
  useToggleFavorite,
} from '@/hooks/use-favorites'
import { neighborHref } from '@/lib/menu/favorites-store'
import { cn } from '@/lib/utils'

/**
 * Rendered order of the Favorites group, or `null` outside it. A row that
 * finds an order is a favorite row and gets Move up / Move down. It is the
 * rendered order (not the stored pin list) so a stale pin never makes a
 * step look like a no-op.
 */
const FavoritesOrderContext = createContext<readonly string[] | null>(null)

export const FavoritesOrderProvider = FavoritesOrderContext.Provider

const itemClasses = 'min-h-11 gap-2 px-2'

interface RowActionsMenuProps {
  href: string
  title: string
  /** Step left of the absolute `isNew`/count badge on a top-level row. */
  hasBadge?: boolean
}

/**
 * Touch replacement for the hover pin / hide / drag grip: below `lg` there is
 * no hover. A sibling of the row link, so it never navigates.
 */
export function RowActionsMenu({ href, title, hasBadge }: RowActionsMenuProps) {
  const isPinned = useIsFavorite(href)
  const toggleFavorite = useToggleFavorite()
  const moveFavorite = useMoveFavorite()
  const hideMenuItem = useHideMenuItem()
  const favoritesOrder = useContext(FavoritesOrderContext)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-testid="row-actions-trigger"
        aria-label="Page actions"
        title={`${title} actions`}
        className={cn(
          'absolute top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-md p-0 text-sidebar-foreground outline-hidden hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring aria-expanded:bg-sidebar-accent group-data-[collapsible=icon]:hidden lg:hidden',
          rightEdge.rowActions,
          hasBadge && rightEdge.rowActionsBesideBadge
        )}
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem
          className={itemClasses}
          onClick={() => toggleFavorite(href)}
        >
          <Pin className={cn(isPinned && 'fill-current')} />
          {isPinned ? 'Unpin' : 'Pin'}
        </DropdownMenuItem>
        <DropdownMenuItem
          className={itemClasses}
          onClick={() => hideMenuItem(href, title)}
        >
          <EyeOff />
          Hide from sidebar
        </DropdownMenuItem>
        {favoritesOrder ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className={itemClasses}
              disabled={neighborHref(favoritesOrder, href, 'up') === null}
              onClick={() => moveFavorite(href, 'up', favoritesOrder)}
            >
              <ArrowUp />
              Move up
            </DropdownMenuItem>
            <DropdownMenuItem
              className={itemClasses}
              disabled={neighborHref(favoritesOrder, href, 'down') === null}
              onClick={() => moveFavorite(href, 'down', favoritesOrder)}
            >
              <ArrowDown />
              Move down
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
