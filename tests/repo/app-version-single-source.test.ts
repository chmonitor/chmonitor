/**
 * The dashboard version has exactly one source: apps/dashboard/src/package.json.
 *
 * `GET /api/version` and the agent attribution headers each used to carry a
 * hardcoded copy, so the public API kept reporting an old version long after
 * release-please bumped the package. Every consumer must read
 * `lib/whats-new/app-version`, never restate a version literal.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)))

const VERSION_SOURCE = 'apps/dashboard/src/lib/whats-new/app-version.ts'

const VERSION_CONSUMERS = [
  'apps/dashboard/src/routes/api/version.ts',
  'apps/dashboard/src/lib/ai/agent/provider-chat-model.ts',
]

function read(file: string): string {
  return readFileSync(resolve(ROOT, file), 'utf8')
}

describe('dashboard app version is single-sourced', () => {
  test('the source reads the version from the app package', () => {
    const source = read(VERSION_SOURCE)
    expect(source).toContain("from '@/package.json'")
    expect(source).toContain('packageInfo.version')
  })

  for (const file of VERSION_CONSUMERS) {
    test(`${file} reads the version instead of restating it`, () => {
      const source = read(file)
      expect(source).not.toContain("'0.2.0'")
      expect(source).toContain('whats-new/app-version')
    })
  }
})
