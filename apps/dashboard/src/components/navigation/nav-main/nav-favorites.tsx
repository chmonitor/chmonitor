import { GripVertical } from 'lucide-react'

import type { DragEndEvent } from '@dnd-kit/core'
import type { MenuItem as MenuItemType } from '@/components/menu/types'

import { MenuItem } from './menu-item'
import { rightEdge } from './right-edge-slots'
import { FavoritesOrderProvider } from './row-actions-menu'
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useCallback } from 'react'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  useSidebar,
} from '@/components/ui/sidebar'
import { useFavoriteHrefs, useReorderFavorites } from '@/hooks/use-favorites'
import { getFavoriteMenuItems } from '@/lib/menu/derive-favorites'
import { usePaletteMenuItems } from '@/lib/menu/use-visible-menu-items'
import { cn } from '@/lib/utils'

interface NavFavoritesProps {
  pathname: string
}

/**
 * Hover-only drag handle. Listeners stay on this button so the title
 * remains a real link (`cursor-pointer`) and a click still navigates.
 */
function FavoriteDragHandle({
  listeners,
  attributes,
  hasBadge,
}: Pick<ReturnType<typeof useSortable>, 'listeners' | 'attributes'> & {
  /** The pin sits at `right-7` instead of `right-2` when the item has a
   * badge slot, so the grip has to step one slot further left to match. */
  hasBadge: boolean
}) {
  return (
    <button
      type="button"
      aria-label="Reorder favorite"
      className={cn(
        'absolute top-1/2 z-10 flex size-5 -translate-y-1/2 cursor-grab items-center justify-center rounded-md text-sidebar-foreground opacity-0 outline-hidden transition-opacity hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:opacity-100 focus-visible:ring-2 active:cursor-grabbing group-hover/menu-item:opacity-100 group-focus-within/menu-item:opacity-100 group-data-[collapsible=icon]:hidden max-lg:hidden',
        rightEdge.hide,
        hasBadge && rightEdge.hideBesideBadge
      )}
      {...attributes}
      {...listeners}
    >
      <GripVertical className="size-3.5" />
    </button>
  )
}

function SortableFavoriteItem({
  item,
  pathname,
  dragEnabled,
}: {
  item: MenuItemType
  pathname: string
  dragEnabled: boolean
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.href, disabled: !dragEnabled })

  return (
    <MenuItem
      item={item}
      pathname={pathname}
      liProps={{
        ref: setNodeRef,
        style: {
          transform: CSS.Transform.toString(transform),
          transition,
        },
        className: cn(isDragging && 'z-10 opacity-60'),
      }}
      leadingAction={
        dragEnabled ? (
          <FavoriteDragHandle
            listeners={listeners}
            attributes={attributes}
            hasBadge={Boolean(item.isNew || item.countKey)}
          />
        ) : undefined
      }
    />
  )
}

/**
 * Derived from the live menu tree by href, so a renamed or removed pinned
 * route is dropped instead of rendering a broken link. Below `lg` there is no
 * drag: the row's "…" menu reorders via `FavoritesOrderProvider`.
 */
export function NavFavorites({ pathname }: NavFavoritesProps) {
  const favoriteHrefs = useFavoriteHrefs()
  // Every allowed page, not just the rail's: a page pinned from a hub or a
  // group flyout while hidden from the sidebar still belongs at the top.
  const favoriteItems = getFavoriteMenuItems(
    usePaletteMenuItems(),
    favoriteHrefs
  )
  const reorderFavorites = useReorderFavorites()
  const { isMobile, state } = useSidebar()
  const dragEnabled = isMobile || state !== 'collapsed'

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (over && active.id !== over.id) {
        reorderFavorites(String(active.id), String(over.id))
      }
    },
    [reorderFavorites]
  )

  if (favoriteItems.length === 0) {
    return null
  }

  const itemIds = favoriteItems.map((item) => item.href)

  return (
    <SidebarGroup className="p-1">
      <SidebarGroupLabel className="h-7 px-2 py-0 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Favorites
      </SidebarGroupLabel>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={dragEnabled ? [restrictToVerticalAxis] : undefined}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
          <FavoritesOrderProvider value={itemIds}>
            <SidebarMenu className="gap-0.5">
              {favoriteItems.map((item) => (
                <SortableFavoriteItem
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  dragEnabled={dragEnabled}
                />
              ))}
            </SidebarMenu>
          </FavoritesOrderProvider>
        </SortableContext>
      </DndContext>
    </SidebarGroup>
  )
}
