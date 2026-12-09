/**
 * Tests for the pack-authoring slice: exporting the built-in catalog as a
 * pack, and the `minChmVersion` compatibility gate in the pack loader.
 *
 * The loader-side enforcement is asserted through `loadPacks` (the stable,
 * directly-testable contract) with an injected fetch stub, matching
 * pack-registry.test.ts.
 */

import { DECLARATIVE_CATALOG } from './catalog'
import { exportBuiltInPack } from './pack-export'
import {
  isPackCompatible,
  loadPacks,
  packManifestSchema,
} from './pack-registry'
import { describe, expect, test } from 'bun:test'

const CATALOG_SIZE = Object.keys(DECLARATIVE_CATALOG).length

function okResponse(text: string): Response {
  return new Response(text, { status: 200 })
}

function packYaml(extraLines: string[] = []): string {
  return [
    'name: versioned-pack',
    'version: "1.0.0"',
    ...extraLines,
    'queries:',
    '  - name: versioned-query',
    '    sql: "SELECT 1"',
    '    columns:',
    '      - value',
  ].join('\n')
}

// ---------------------------------------------------------------------------
// exportBuiltInPack
// ---------------------------------------------------------------------------

describe('exportBuiltInPack', () => {
  test('round-trips through the loader schema with the whole catalog', () => {
    const manifest = exportBuiltInPack({
      name: 'chmonitor-builtin',
      version: '1.0.0',
    })

    const parsed = packManifestSchema.parse(manifest)
    expect(parsed.name).toBe('chmonitor-builtin')
    expect(parsed.version).toBe('1.0.0')
    expect(parsed.minChmVersion).toBeUndefined()
    expect(parsed.queries).toHaveLength(CATALOG_SIZE)
  })

  test('carries minChmVersion when given', () => {
    const manifest = exportBuiltInPack({
      name: 'chmonitor-builtin',
      version: '1.0.0',
      minChmVersion: '0.3.0',
    })

    expect(packManifestSchema.parse(manifest).minChmVersion).toBe('0.3.0')
  })
})

// ---------------------------------------------------------------------------
// isPackCompatible
// ---------------------------------------------------------------------------

describe('isPackCompatible', () => {
  test('a missing minimum is always compatible', () => {
    expect(isPackCompatible(undefined, '0.3.12')).toBe(true)
  })

  test('an equal or older minimum is compatible', () => {
    expect(isPackCompatible('0.3.12', '0.3.12')).toBe(true)
    expect(isPackCompatible('0.2.0', '0.3.12')).toBe(true)
  })

  test('a newer minimum is incompatible', () => {
    expect(isPackCompatible('0.4.0', '0.3.12')).toBe(false)
  })

  test('a v-prefixed minimum compares by its numeric triple', () => {
    expect(isPackCompatible('v0.3.0', '0.3.12')).toBe(true)
  })

  test('unparseable versions do not drop the pack', () => {
    expect(isPackCompatible('not-a-version', '0.3.12')).toBe(true)
    expect(isPackCompatible('0.4.0', 'dev')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// loadPacks minChmVersion enforcement
// ---------------------------------------------------------------------------

describe('loadPacks minChmVersion enforcement', () => {
  test('a pack requiring a newer chmonitor is skipped with one warning', async () => {
    const fetchImpl = (async () =>
      okResponse(
        packYaml(['minChmVersion: "999.0.0"'])
      )) as unknown as typeof fetch

    const result = await loadPacks(
      ['https://example.com/future.yaml'],
      fetchImpl
    )

    expect(result.catalog).toEqual({})
    expect(result.skipped).toHaveLength(1)
    expect(result.skipped[0].source).toBe('https://example.com/future.yaml')
    expect(result.skipped[0].error).toContain('999.0.0')
    expect(result.skipped[0].error).toContain('Incompatible pack')
  })

  test('a pack requiring an older chmonitor loads as before', async () => {
    const fetchImpl = (async () =>
      okResponse(
        packYaml(['minChmVersion: "0.0.1"'])
      )) as unknown as typeof fetch

    const result = await loadPacks(['https://example.com/old.yaml'], fetchImpl)

    expect(result.skipped).toEqual([])
    expect(result.catalog['versioned-query']).toBeDefined()
  })
})
