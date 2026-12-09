import { Database } from 'bun:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Apply every .sql migration in filename order to an in-memory DB. */
export function createMigratedDb(migrationsDir: string): Database {
  const db = new Database(':memory:')
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
  for (const file of files) {
    db.exec(readFileSync(join(migrationsDir, file), 'utf8'))
  }
  return db
}
