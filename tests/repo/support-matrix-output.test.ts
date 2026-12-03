/**
 * scripts/build-support-matrix.ts writes the support matrix page. It once kept
 * writing to docs/versions/v0.3/..., a directory that no longer exists, and
 * silently recreated it. The output path must be the real docs page.
 */

import { OUTPUT_PATH } from '../../scripts/build-support-matrix'
import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = fileURLToPath(new URL('../../', import.meta.url))

describe('support matrix generator', () => {
  test('writes to a page that already exists in the repo', () => {
    expect(existsSync(join(repoRoot, OUTPUT_PATH))).toBe(true)
  })

  test('does not write into the removed docs/versions tree', () => {
    expect(OUTPUT_PATH.startsWith('docs/versions/')).toBe(false)
  })
})
