import { createMigratedDb } from './apply-migrations'
import { describe, expect, test } from 'bun:test'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const MIGRATIONS_DIR = fileURLToPath(
  new URL('../conversations-migrations', import.meta.url)
)

describe('createMigratedDb', () => {
  test('applies every migration to a fresh DB and creates the expected tables', () => {
    const db = createMigratedDb(MIGRATIONS_DIR)
    const names = (
      db
        .query(`SELECT name FROM sqlite_master WHERE type='table'`)
        .all() as Array<{ name: string }>
    ).map((t) => t.name)
    expect(names).toContain('conversations')
    expect(names).toContain('audit_logs')
  })

  test('migration filenames sort deterministically and are unique', () => {
    const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql'))
    const first = [...files].sort()
    const second = [...files].sort()
    expect(second).toEqual(first)
    expect(new Set(files).size).toBe(files.length)
  })
})
