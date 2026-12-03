/**
 * The fetch "error" redirect mode throws a TypeError at Request construction on
 * Cloudflare Workers, so an outbound fetch using it fails in production while
 * passing under Bun. Use `fetchNoRedirect` (src/lib/net/no-redirect-fetch.ts).
 */

import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dir, '../..')
const SELF = 'tests/repo/no-redirect-error.test.ts'
const PATTERN = new RegExp(
  ['redirect\\s*[:=]', '[^,;}\\n]{0,80}', '[\'"]', 'error', '[\'"]'].join('')
)

describe('outbound fetch redirect policy', () => {
  test('no source file requests the unsupported error redirect mode', () => {
    const files = new Bun.Glob('{apps,packages}/**/*.{ts,tsx,js,mjs}')
    const offenders: string[] = []
    let scanned = 0
    for (const rel of files.scanSync({ cwd: ROOT })) {
      if (
        rel.includes('node_modules/') ||
        rel.includes('/dist/') ||
        rel === SELF
      )
        continue
      scanned += 1
      if (PATTERN.test(readFileSync(resolve(ROOT, rel), 'utf8')))
        offenders.push(rel)
    }
    expect(scanned).toBeGreaterThan(1000)
    expect(offenders).toEqual([])
  })
})
