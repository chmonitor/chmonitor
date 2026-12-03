/**
 * The fetch "error" redirect mode throws a TypeError at Request construction on
 * Cloudflare Workers, so an outbound fetch using it fails in production while
 * passing under Bun. Use `fetchNoRedirect` (src/lib/net/no-redirect-fetch.ts).
 */

import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')
const SELF = 'tests/repo/no-redirect-error.test.ts'
const PATTERN = new RegExp(
  ['redirect[\'"]?\\s*[:=]', '[^,;}\\n]{0,80}', '[\'"]', 'error', '[\'"]'].join(
    ''
  )
)

describe('outbound fetch redirect policy', () => {
  test('pattern matches every spelling of the error redirect mode', () => {
    for (const src of [
      "redirect: 'error'",
      '"redirect": "error"',
      "'redirect':'error'",
      "init.redirect = 'error'",
      "redirect: c ? 'manual' : 'error'",
    ])
      expect(PATTERN.test(src)).toBe(true)
  })

  test('pattern ignores unrelated redirect and error words', () => {
    for (const src of [
      "if (redirect) return { status: 'error' }",
      "toast({ title: 'redirect failed', variant: 'error' })",
    ])
      expect(PATTERN.test(src)).toBe(false)
  })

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
