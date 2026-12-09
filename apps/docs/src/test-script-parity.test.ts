import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const appRoot = fileURLToPath(new URL('..', import.meta.url)) // apps/docs
const script = (
  JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>
  }
).scripts.test

function collect(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...collect(full))
    else if (/\.test\.(ts|tsx|mjs)$/.test(entry))
      out.push(relative(appRoot, full))
  }
  return out
}

const files = [...collect(join(appRoot, 'src')), 'wrangler.toml.test.ts']
const tokens = script.split(/\s+/)

function covered(file: string): boolean {
  return tokens.some((token) => {
    if (!token.includes('*')) return token === file
    const pattern = token
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
    return new RegExp(`^${pattern}$`).test(file)
  })
}

describe('apps/docs test script', () => {
  test('runs every test file', () => {
    expect(files.filter((file) => !covered(file))).toEqual([])
  })
})
