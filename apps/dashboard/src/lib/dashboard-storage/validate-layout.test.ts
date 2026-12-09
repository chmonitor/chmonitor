/**
 * Strict import validation: a layout that came from a file or a shared link
 * must round-trip when valid, and be REJECTED with a reason when not. The
 * lenient `normalizeLayout` behaviour (drop invalid widgets) is
 * intentionally not what these tests expect.
 */

import type { DashboardLayout } from '@/types/dashboard-layout'

import {
  DASHBOARD_EXPORT_VERSION,
  MAX_IMPORTED_LAYOUT_BYTES,
  MAX_IMPORTED_WIDGETS,
  serializeDashboardExport,
  validateImportedLayout,
} from './validate-layout'
import { describe, expect, test } from 'bun:test'

const LAYOUT: DashboardLayout = {
  widgets: [
    {
      id: 'w1',
      type: 'chart',
      chartName: 'query-count',
      x: 0,
      y: 0,
      w: 6,
      h: 4,
    },
    {
      id: 'w2',
      type: 'text',
      title: 'Notes',
      x: 6,
      y: 0,
      w: 6,
      h: 4,
      props: { markdown: '# hello' },
    },
  ],
}

function exported(overrides: Record<string, unknown> = {}): unknown {
  return {
    version: DASHBOARD_EXPORT_VERSION,
    name: 'My dashboard',
    layout: LAYOUT,
    ...overrides,
  }
}

describe('validateImportedLayout', () => {
  test('a valid export round-trips through serialize → validate', () => {
    const result = validateImportedLayout(
      serializeDashboardExport('My dashboard', LAYOUT)
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.layout).toEqual(LAYOUT)
    expect(result.name).toBe('My dashboard')
  })

  test('accepts the bare persisted layout_json shape as version 1', () => {
    const result = validateImportedLayout(LAYOUT)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.layout).toEqual(LAYOUT)
    expect(result.name).toBeUndefined()
  })

  test('accepts an already-parsed envelope object', () => {
    expect(validateImportedLayout(exported()).ok).toBe(true)
  })

  test('rejects a widget without a type', () => {
    const result = validateImportedLayout({
      version: DASHBOARD_EXPORT_VERSION,
      layout: {
        widgets: [{ id: 'w1', x: 0, y: 0, w: 6, h: 4 }],
      },
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toContain('Widget 1')
  })

  test('rejects an unknown widget type', () => {
    const result = validateImportedLayout({
      widgets: [{ id: 'w1', type: 'iframe', x: 0, y: 0, w: 6, h: 4 }],
    })
    expect(result.ok).toBe(false)
  })

  test('rejects a widget whose geometry leaves the grid', () => {
    const result = validateImportedLayout({
      widgets: [
        { id: 'w1', type: 'chart', chartName: 'c', x: 10, y: 0, w: 6, h: 4 },
      ],
    })
    expect(result.ok).toBe(false)
  })

  test('rejects an unsupported version', () => {
    const result = validateImportedLayout(
      exported({ version: DASHBOARD_EXPORT_VERSION + 1 })
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/version/i)
  })

  test('rejects duplicate widget ids', () => {
    const result = validateImportedLayout({
      widgets: [
        { id: 'same', type: 'chart', chartName: 'a', x: 0, y: 0, w: 6, h: 4 },
        { id: 'same', type: 'chart', chartName: 'b', x: 6, y: 0, w: 6, h: 4 },
      ],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/duplicate/i)
  })

  test('rejects too many widgets', () => {
    const widgets = Array.from(
      { length: MAX_IMPORTED_WIDGETS + 1 },
      (_, i) => ({
        id: `w${i}`,
        type: 'chart' as const,
        chartName: 'c',
        x: 0,
        y: 0,
        w: 6,
        h: 4,
      })
    )
    const result = validateImportedLayout({ widgets })
    expect(result.ok).toBe(false)
  })

  test('rejects an oversized text payload', () => {
    const result = validateImportedLayout(
      'x'.repeat(MAX_IMPORTED_LAYOUT_BYTES + 1)
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/too large/i)
  })

  test('rejects an oversized parsed payload', () => {
    const result = validateImportedLayout({
      widgets: [
        {
          id: 'w1',
          type: 'text',
          x: 0,
          y: 0,
          w: 6,
          h: 4,
          props: { markdown: 'y'.repeat(MAX_IMPORTED_LAYOUT_BYTES) },
        },
      ],
    })
    expect(result.ok).toBe(false)
  })

  test('rejects invalid JSON text', () => {
    const result = validateImportedLayout('{not json')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/json/i)
  })

  test('rejects a non-object payload', () => {
    expect(validateImportedLayout(null).ok).toBe(false)
    expect(validateImportedLayout([1, 2, 3]).ok).toBe(false)
    expect(validateImportedLayout(42).ok).toBe(false)
  })

  test('rejects a layout without a widgets array', () => {
    expect(validateImportedLayout({ widgets: 'nope' }).ok).toBe(false)
    expect(validateImportedLayout({ version: 1, layout: {} }).ok).toBe(false)
  })
})
