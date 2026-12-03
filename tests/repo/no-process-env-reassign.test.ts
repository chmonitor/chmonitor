/**
 * Under bun, `import.meta.env` is the same object as `process.env` only until
 * a test file reassigns `process.env`. After that, later files in the same
 * `bun test` process that set `process.env.X` are invisible to code reading
 * `import.meta.env.X`. Tests must mutate `process.env` in place (set/delete
 * keys, restore key by key) and never swap the object.
 */

import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..')
const SELF = 'tests/repo/no-process-env-reassign.test.ts'
// `process.env =` but not `process.env.X =`, `process.env[k] =` or `==`.
const PATTERN = new RegExp(['process\\.env', '\\s*', '=', '(?!=)'].join(''))

describe('process.env reassignment in tests', () => {
  test('pattern flags reassignment and ignores in-place writes', () => {
    expect(PATTERN.test('process.env = { ...saved }')).toBe(true)
    expect(PATTERN.test('process.env=originalEnv')).toBe(true)
    expect(PATTERN.test('process.env.FOO = "1"')).toBe(false)
    expect(PATTERN.test('process.env[key] = "1"')).toBe(false)
    expect(PATTERN.test('process.env === other')).toBe(false)
  })

  test('no test file reassigns process.env', () => {
    const files = new Bun.Glob(
      '{apps,packages,tests}/**/*.test.{ts,tsx,js,mjs}'
    )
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
      const lines = readFileSync(resolve(ROOT, rel), 'utf8').split('\n')
      lines.forEach((line, i) => {
        if (PATTERN.test(line)) offenders.push(`${rel}:${i + 1}`)
      })
    }
    expect(scanned).toBeGreaterThan(500)
    expect(offenders).toEqual([])
  })
})
