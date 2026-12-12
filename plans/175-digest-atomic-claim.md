# Plan 175: Claim due digest entries atomically

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/health/alert-digest-buffer-store.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S-M
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`takeDueDigestEntries` reads due rows and deletes them in two separate statements. A sweep can exceed its 10-minute cadence (or be triggered manually), and the sweep route has no overlap lock, so two overlapping sweeps can both select the same rows before either deletes them and deliver the same buffered alerts twice. The store's own comment already treats a delete failure as a duplicate risk; this closes the interleaving window.

## Current state

`apps/dashboard/src/lib/health/alert-digest-buffer-store.ts:128-156`:

```ts
const result = await db.prepare(
  `SELECT id, entry_json FROM ${TABLE}
   WHERE owner_id = ?1 AND flush_after <= ?2
   ORDER BY flush_after ASC, created_at ASC
   LIMIT ?3`).bind(ownerId, now, MAX_FLUSH_ROWS).all<D1BufferRow & { id: string }>()
const rows = result.results ?? []
if (rows.length === 0) return []
// Delete what we're about to return so a later tick never re-flushes it.
const ids = rows.map((r) => r.id)
...
await db.prepare(`DELETE FROM ${TABLE} WHERE id IN (${placeholders})`).bind(...ids).run()
```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Store tests | `cd apps/dashboard && bun test src/lib/health --isolate -t 'digest'` | pass |
| Full health tests | `cd apps/dashboard && bun test src/lib/health --isolate` | pass |
| Typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/lib/health/alert-digest-buffer-store.ts`
- Its test file (`rg --files apps/dashboard/src/lib/health | rg digest-buffer`).

**Out of scope**:
- The sweep route and any locking mechanism.
- The D1 schema.

## Git workflow

- Branch: `fix/digest-atomic-claim`
- Conventional commit, e.g. `fix(health): claim due digest entries atomically`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: One statement

Replace the SELECT+DELETE pair with a single claim:

```ts
const result = await db
  .prepare(
    `DELETE FROM ${TABLE}
     WHERE id IN (
       SELECT id FROM ${TABLE}
       WHERE owner_id = ?1 AND flush_after <= ?2
       ORDER BY flush_after ASC, created_at ASC
       LIMIT ?3
     )
     RETURNING id, entry_json`
  )
  .bind(ownerId, now, MAX_FLUSH_ROWS)
  .all<D1BufferRow & { id: string }>()
```

Keep the error handling (never throws; returns `[]`), and keep the returned
shape identical. Note: `RETURNING` on D1 must be consumed with `.all()` or
`.run()`, never `.first()` (see the kb note on D1 RETURNING).

**Verify**: `rg -n 'RETURNING' apps/dashboard/src/lib/health/alert-digest-buffer-store.ts` → one statement; `rg -n 'DELETE FROM' apps/dashboard/src/lib/health/alert-digest-buffer-store.ts` → one occurrence.

### Step 2: Tests

- Existing: the store test must still show entries returned once and gone after.
- Add: calling `takeDueDigestEntries` twice in a row returns entries the first time and `[]` the second (no double take).
- If the test harness can interleave two calls (a mock D1 that yields between statements), add a test where two concurrent takes return disjoint sets. If it cannot, say so in the report and rely on the single-statement proof.

**Verify**: `cd apps/dashboard && bun test src/lib/health --isolate` → pass.

## Test plan

The existing store test plus the double-take case; the concurrency case only if the harness supports interleaving.

## Done criteria

- [ ] One SQL statement performs take
- [ ] Returned shape unchanged
- [ ] Double-take returns empty
- [ ] Health tests and typecheck pass
- [ ] `git status --short` lists only the two in-scope files

## STOP conditions

- The D1 test double does not support `DELETE ... RETURNING` (report; do not fall back to two statements silently).
- `bun:sqlite` and D1 differ on RETURNING semantics in a way the test cannot express.

## Maintenance notes

- If an overlap lock is added to the sweep later, this claim remains the second line of defense.
