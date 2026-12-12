# Plan 157: Run the real D1 migrations in the SQL tests instead of hand-copied schemas

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/conversation-store/d1-store.sql.test.ts apps/dashboard/src/lib/audit/query.sql.test.ts apps/dashboard/src/db/`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW-MED
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The D1 SQL tests rebuild tables by hand from a comment that says "mirrors
migration X". They therefore prove the SQL against a schema a test author typed,
not the schema production gets. A migration that fails on an existing DB, or a
column that drifted from the mirror, is caught only when `wrangler d1 migrations
apply` runs at deploy. Applying the committed migrations in tests makes the
schema under test the real one.

## Current state

- Migrations: `apps/dashboard/src/db/conversations-migrations/` (49 `.sql`
  files; `wrangler.toml` references them). Numeric prefixes repeat across
  directories (e.g. 0010, 0014, 0015, 0024), so order must be deterministic by
  filename sort, and duplicate prefixes should be reported, not silently trusted.
- `apps/dashboard/src/lib/conversation-store/d1-store.sql.test.ts:29-37`:
  ```ts
  function seed() {
    const db = new Database(':memory:')
    // PK is `id` alone — mirrors db/conversations-migrations/0001_conversations.sql
    db.run(`CREATE TABLE conversations (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT, messages TEXT,
      message_count INTEGER, created_at INTEGER, updated_at INTEGER)`)
    ...
  }
  ```
- `apps/dashboard/src/lib/audit/query.sql.test.ts:34`: "Mirrors ... 0010_audit_logs.sql exactly".
- Runtime: `bun:sqlite` (`Database`), as used by these tests.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Conversation SQL test | `cd apps/dashboard && bun test src/lib/conversation-store/d1-store.sql.test.ts --isolate` | all pass |
| Audit SQL test | `cd apps/dashboard && bun test src/lib/audit/query.sql.test.ts --isolate` | all pass |
| Migration helper test | `cd apps/dashboard && bun test src/db/test-utils/apply-migrations.test.ts --isolate` | all pass |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/db/test-utils/apply-migrations.ts` (create)
- `apps/dashboard/src/db/test-utils/apply-migrations.test.ts` (create)
- `apps/dashboard/src/lib/conversation-store/d1-store.sql.test.ts`
- `apps/dashboard/src/lib/audit/query.sql.test.ts`

**Out of scope**:
- The migration `.sql` files (never edit them here; if two are contradictory, STOP).
- Production code.

## Git workflow

- Branch: `test/real-d1-migrations`
- Conventional commit, e.g. `test(dashboard): apply real D1 migrations in SQL tests`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add the helper

Create `apps/dashboard/src/db/test-utils/apply-migrations.ts`:

```ts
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
```

Use `exec` (multi-statement), not `run`. Use an absolute dir resolved from the
test file (`fileURLToPath(new URL('../../../db/conversations-migrations', import.meta.url))`).

**Verify**: `pnpm exec biome check apps/dashboard/src/db/test-utils/apply-migrations.ts` → exit 0.

### Step 2: Add the helper's own test

Create `apply-migrations.test.ts`:
- Applying the conversations migrations to a fresh DB succeeds.
- `conversations` and the audit table exist afterwards
  (`SELECT name FROM sqlite_master WHERE type='table'`).
- Filenames sort deterministically (sort twice, same list) and no two files share
  an identical filename.

**Verify**: `cd apps/dashboard && bun test src/db/test-utils/apply-migrations.test.ts --isolate` → pass.

### Step 3: Switch the two SQL tests

In `d1-store.sql.test.ts`, replace the hand-built `CREATE TABLE` in `seed()` with
`const db = createMigratedDb(<dir>)` (keep the inserted row). In
`audit/query.sql.test.ts`, do the same for its table.

**Verify**: both suites pass unchanged in test count (`bun test <file> --isolate`).

### Step 4: Prove the tests now track real schema

Temporarily append a harmless column to the last migration
(`ALTER TABLE conversations ADD COLUMN zz_probe TEXT;`), run the conversation
test, confirm it still passes (schema comes from migrations), then revert the
migration.

**Verify**: green run with the probe applied and after reverting.

## Test plan

- New: `apply-migrations.test.ts`.
- Changed: the two SQL suites now execute against the migrated schema.
- No test case may be deleted; if a case fails against the real schema, STOP and
  report the drift.

## Done criteria

- [ ] Helper + its test exist and pass
- [ ] Both SQL suites pass with the hand-copied `CREATE TABLE` removed
- [ ] Step 4 probe observed
- [ ] `pnpm exec biome check` exits 0
- [ ] `git status --short` lists only the four in-scope files

## STOP conditions

- A migration uses syntax `bun:sqlite` rejects (e.g. a D1-only pragma): report the file and statement.
- Applying the real migrations makes an existing SQL test fail: that is schema drift; report it (do not edit migrations or weaken the test).
- Duplicate numeric prefixes make order ambiguous in a way that changes the schema: report.

## Maintenance notes

- New migrations are picked up automatically; tests now fail if a migration is invalid.
- The helper is test-only; keep it out of production bundles.
- Reviewer: confirm no migration was edited and the two suites assert the same behavior as before.
