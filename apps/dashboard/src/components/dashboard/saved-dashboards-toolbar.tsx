import {
  Bookmark,
  Download,
  Link2Off,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react'
import { toast } from 'sonner'

import type { ChangeEvent } from 'react'
import type { DashboardLayout } from '@/types/dashboard-layout'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  deleteDashboard,
  listDashboards,
  loadDashboard,
  saveDashboard,
  shareDashboard,
  unshareDashboard,
} from '@/lib/dashboard-storage'
import {
  MAX_IMPORTED_LAYOUT_BYTES,
  serializeDashboardExport,
  validateImportedLayout,
} from '@/lib/dashboard-storage/validate-layout'

interface SavedDashboardsToolbarProps {
  layout: DashboardLayout
  onLoad: (layout: DashboardLayout) => void
}

/** File-safe download name: `my dash` → `my-dash.dashboard.json`. */
function exportFileName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug || 'dashboard'}.dashboard.json`
}

/** Public viewer URL for a share slug (the `/share/$slug` page). */
function shareUrl(slug: string): string {
  return `${window.location.origin}/share/${slug}`
}

export function SavedDashboardsToolbar({
  layout,
  onLoad,
}: SavedDashboardsToolbarProps) {
  const [savedNames, setSavedNames] = useState<string[]>([])
  const [activeName, setActiveName] = useState<string>('')
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [sharing, setSharing] = useState(false)
  // Slug minted in this session. The list API projects only {name, layout},
  // so the toolbar cannot know a dashboard's share state after a reload.
  const [sharedSlug, setSharedSlug] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const refreshList = async () => {
    setSavedNames(await listDashboards())
  }

  // Load the saved list on mount (inline to keep an empty dependency array).
  useEffect(() => {
    let cancelled = false
    listDashboards().then((names) => {
      if (!cancelled) setSavedNames(names)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleLoad(name: string) {
    const loaded = await loadDashboard(name)
    if (loaded) {
      setActiveName(name)
      onLoad(loaded)
    }
  }

  async function handleSave() {
    if (layout.widgets.length === 0) {
      toast.error('Add at least one widget before saving.')
      return
    }
    const name = window.prompt('Dashboard name:')?.trim()
    if (!name) return
    try {
      await saveDashboard(name, layout)
      setActiveName(name)
      await refreshList()
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to save dashboard.'
      )
    }
  }

  async function handleDelete() {
    if (!activeName) return
    setDeleting(true)
    try {
      await deleteDashboard(activeName)
      setActiveName('')
      setSharedSlug(null)
      await refreshList()
      setConfirmDeleteOpen(false)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to delete dashboard.'
      )
    } finally {
      setDeleting(false)
    }
  }

  async function handleShare() {
    if (!activeName) return
    setSharing(true)
    try {
      // Idempotent server-side: an already-shared dashboard keeps its slug.
      const slug = await shareDashboard(activeName)
      setSharedSlug(slug)
      const url = shareUrl(slug)
      try {
        await navigator.clipboard.writeText(url)
        toast.success('Share link copied', { description: url })
      } catch {
        // Clipboard is unavailable outside a secure context.
        window.prompt('Copy this share link:', url)
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to share dashboard.'
      )
    } finally {
      setSharing(false)
    }
  }

  async function handleUnshare() {
    if (!activeName) return
    if (
      !window.confirm(
        `Stop sharing "${activeName}"? Existing links will stop working.`
      )
    ) {
      return
    }
    setSharing(true)
    try {
      await unshareDashboard(activeName)
      setSharedSlug(null)
      toast.success('Sharing turned off')
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to unshare dashboard.'
      )
    } finally {
      setSharing(false)
    }
  }

  function handleExport() {
    const name = activeName || 'dashboard'
    const blob = new Blob([serializeDashboardExport(name, layout)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = exportFileName(name)
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Reset so picking the same file again still fires onChange.
    event.target.value = ''
    if (!file) return

    if (file.size > MAX_IMPORTED_LAYOUT_BYTES) {
      toast.error(`File is too large (max ${MAX_IMPORTED_LAYOUT_BYTES} bytes).`)
      return
    }

    const result = validateImportedLayout(await file.text())
    if (!result.ok) {
      toast.error('Invalid dashboard file', { description: result.error })
      return
    }

    const suggestedName =
      result.name || file.name.replace(/\.dashboard\.json$|\.json$/i, '')
    const name = window
      .prompt('Save imported dashboard as:', suggestedName)
      ?.trim()
    if (!name) return

    try {
      await saveDashboard(name, result.layout)
      setActiveName(name)
      await refreshList()
      onLoad(result.layout)
      toast.success(`Imported "${name}"`)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to import dashboard.'
      )
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={activeName}
        onValueChange={(value) => {
          if (value != null) void handleLoad(value)
        }}
      >
        <SelectTrigger
          className="w-full sm:w-48"
          aria-label={
            activeName
              ? `Saved dashboard: ${activeName}`
              : 'Load saved dashboard'
          }
        >
          <SelectValue placeholder="Saved dashboards…" />
        </SelectTrigger>
        <SelectContent>
          {savedNames.length === 0 ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">
              No saved dashboards
            </div>
          ) : (
            savedNames.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>

      <Button
        variant="outline"
        size="sm"
        onClick={handleSave}
        title="Save current dashboard"
      >
        <Bookmark className="mr-1 size-3" />
        Save
      </Button>

      {activeName && (
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={handleShare}
            disabled={sharing}
            title={
              sharedSlug
                ? `Copy the share link for "${activeName}"`
                : `Create a read-only share link for "${activeName}"`
            }
          >
            <Share2 className="mr-1 size-3" />
            Share
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleUnshare}
            disabled={sharing}
            title={`Revoke the share link for "${activeName}"`}
          >
            <Link2Off className="mr-1 size-3" />
            Unshare
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmDeleteOpen(true)}
            title={`Delete "${activeName}"`}
            className="text-destructive hover:text-destructive"
          >
            <Trash2 className="mr-1 size-3" />
            Delete
          </Button>

          <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Delete dashboard?</DialogTitle>
                <DialogDescription>
                  {`Delete the saved dashboard "${activeName}"? This cannot be undone.`}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setConfirmDeleteOpen(false)}
                  disabled={deleting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting…' : 'Delete'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}

      <Button
        variant="outline"
        size="sm"
        onClick={handleExport}
        disabled={layout.widgets.length === 0}
        title="Download the current dashboard as JSON"
      >
        <Download className="mr-1 size-3" />
        Export
      </Button>

      <Button
        variant="outline"
        size="sm"
        onClick={() => fileInputRef.current?.click()}
        title="Import a dashboard JSON file"
      >
        <Upload className="mr-1 size-3" />
        Import
      </Button>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleImportFile}
      />
    </div>
  )
}
