/**
 * Strict validation for dashboard layouts that come from OUTSIDE this
 * browser: an imported export file or a shared-link payload.
 *
 * The persisted shape (`DashboardLayout` in `@/types/dashboard-layout`) is
 * the interchange format. `normalizeLayout` is deliberately lenient — it
 * drops invalid widgets so a corrupt saved row still loads. That is wrong
 * for untrusted input: a partially-invalid file should be rejected with a
 * reason, not silently lose widgets. This module is the strict
 * counterpart: every widget must pass `isValidWidget`, widget ids must be
 * unique, the format version must be known, and the payload is bounded by
 * bytes and widget count so a hostile file cannot freeze the tab or bloat
 * storage. The viewer and the toolbar both run it BEFORE rendering or
 * saving anything.
 */

import type { DashboardLayout, DashboardWidget } from '@/types/dashboard-layout'

import { isValidWidget } from '@/types/dashboard-layout'

/** Version written into every export file; bump when the shape changes. */
export const DASHBOARD_EXPORT_VERSION = 1

/**
 * Raw text cap. Real layouts are a few KB; this only stops hostile input.
 * The UI also checks the picked file's byte size against it before reading.
 */
export const MAX_IMPORTED_LAYOUT_BYTES = 256 * 1024

/** Widget-count cap, independent of bytes (many tiny widgets are hostile too). */
export const MAX_IMPORTED_WIDGETS = 64

/**
 * On-disk export envelope. `layout` is exactly the persisted `layout_json`,
 * so an export imports cleanly through the existing save path and a bare
 * persisted layout is also accepted on import (see `validateImportedLayout`).
 */
export interface DashboardExport {
  version: typeof DASHBOARD_EXPORT_VERSION
  name: string
  layout: DashboardLayout
}

export type ImportedLayoutResult =
  | { ok: true; layout: DashboardLayout; name?: string }
  | { ok: false; error: string }

/** Serialize a dashboard for download. The inverse of `validateImportedLayout`. */
export function serializeDashboardExport(
  name: string,
  layout: DashboardLayout
): string {
  const payload: DashboardExport = {
    version: DASHBOARD_EXPORT_VERSION,
    name,
    layout,
  }
  return JSON.stringify(payload, null, 2)
}

function validateLayoutValue(value: unknown): ImportedLayoutResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: 'Expected a dashboard object.' }
  }
  const rec = value as Record<string, unknown>

  // Versioned export envelope `{ version, name, layout }`. A bare
  // `{ widgets: [...] }` (the persisted layout_json) is accepted as v1.
  const isEnvelope = 'layout' in rec || 'version' in rec
  let name: string | undefined
  let layoutInput: unknown = rec
  if (isEnvelope) {
    if (rec.version !== DASHBOARD_EXPORT_VERSION) {
      return {
        ok: false,
        error: `Unsupported dashboard format version (expected ${DASHBOARD_EXPORT_VERSION}).`,
      }
    }
    layoutInput = rec.layout
    if (typeof rec.name === 'string' && rec.name.trim()) {
      name = rec.name.trim()
    }
  }

  const widgetsInput =
    layoutInput && typeof layoutInput === 'object'
      ? (layoutInput as { widgets?: unknown }).widgets
      : undefined
  if (!Array.isArray(widgetsInput)) {
    return { ok: false, error: 'Dashboard layout must be { widgets: [] }.' }
  }
  if (widgetsInput.length > MAX_IMPORTED_WIDGETS) {
    return {
      ok: false,
      error: `Too many widgets (max ${MAX_IMPORTED_WIDGETS}).`,
    }
  }

  const widgets: DashboardWidget[] = []
  const ids = new Set<string>()
  for (const [index, widget] of widgetsInput.entries()) {
    if (!isValidWidget(widget)) {
      return {
        ok: false,
        error: `Widget ${index + 1} is not a valid dashboard widget.`,
      }
    }
    if (ids.has(widget.id)) {
      return { ok: false, error: `Duplicate widget id "${widget.id}".` }
    }
    ids.add(widget.id)
    widgets.push(widget)
  }

  return { ok: true, layout: { widgets }, name }
}

/**
 * Validate a dashboard import from a file's text or an already-parsed value
 * (e.g. the share endpoint's JSON body). Accepts either the versioned export
 * envelope or the bare persisted layout. Never throws: every failure is
 * returned as `{ ok: false, error }` with a message fit for a toast.
 */
export function validateImportedLayout(input: unknown): ImportedLayoutResult {
  if (typeof input === 'string') {
    if (input.length > MAX_IMPORTED_LAYOUT_BYTES) {
      return {
        ok: false,
        error: `File is too large (max ${MAX_IMPORTED_LAYOUT_BYTES} bytes).`,
      }
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(input)
    } catch {
      return { ok: false, error: 'File is not valid JSON.' }
    }
    return validateLayoutValue(parsed)
  }

  let serialized: string | undefined
  try {
    serialized = JSON.stringify(input)
  } catch {
    return { ok: false, error: 'Payload is not serializable JSON.' }
  }
  if ((serialized ?? '').length > MAX_IMPORTED_LAYOUT_BYTES) {
    return {
      ok: false,
      error: `Payload is too large (max ${MAX_IMPORTED_LAYOUT_BYTES} bytes).`,
    }
  }
  return validateLayoutValue(input)
}
