# Plan 167: Give advisor recommendations a life (stable key + outcome state)

> **Executor instructions**: Follow this plan step by step. This is a SPIKE:
> the deliverable is a design note plus one tested pure function, not the full
> feature. Run every verification command and confirm the expected result. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/findings apps/dashboard/src/lib/ai/advisor/optimization-plan`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M (spike + one function; full feature is L)
- **Risk**: LOW (prototype only)
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The product's wedge is advice, yet nothing records whether a recommendation was applied or helped. Findings are append-only with a 30-day TTL and no id/status/outcome; the advisor already emits Verify and Rollback SQL; the "history" route is a query-log picker. A DBA cannot see before/after, and the team cannot report hit-rate or feed verified wins into the weekly report. This spike defines the identity and state model so a later build plan is not guesswork.

## Current state

- `apps/dashboard/src/lib/findings/findings-store.ts:33-45` — columns `event_time, host_id, severity, category, source, title, detail, metric, value`; MergeTree ordered by `event_time`, 30-day TTL.
- `apps/dashboard/src/lib/ai/advisor/optimization-plan/items.ts:103,159-160` and `optimization-plan/markdown.ts:40-41` — advisor output already carries Verify and Rollback SQL.
- `apps/dashboard/src/routes/api/v1/advisor/history.ts:2` — history is a `system.query_log` picker, not advisor runs.
- No migration under `apps/dashboard/src/db/conversations-migrations/` mentions advisor, recommendation or outcome.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Key tests | `cd apps/dashboard && bun test src/lib/findings --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `docs/knowledge/advisor-recommendation-lifecycle.md` (create: design note)
- `apps/dashboard/src/lib/findings/recommendation-key.ts` (create)
- `apps/dashboard/src/lib/findings/recommendation-key.test.ts` (create)

**Out of scope**:
- Any D1 migration, API route, or UI (that is the build plan).
- Changing the findings table.
- Executing any SQL against a cluster.

## Git workflow

- Branch: `spike/advisor-recommendation-lifecycle`
- Conventional commit, e.g. `spike(advisor): define recommendation identity and outcomes`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Design note

Answer with recommendations:
1. **Stable identity**: how to key a recommendation across runs (host + category + normalized title/detail? a hash of the source finding's `metric` + target object?). It must survive reruns with slightly different numbers (e.g. a value in `detail`).
2. **State model**: `open → applied | dismissed → verified | regressed`? Who sets each state, and when does a state expire?
3. **Storage**: extend findings (a new table is cleaner: `advisor_recommendations(id, host_id, key, state, first_seen, last_seen, applied_at, outcome_json)`) vs a KV. Weigh TTL (30-day findings vs lasting outcomes).
4. **Re-check**: running the stored Verify SQL read-only (`readonly=1`, SELECT/EXPLAIN only) and recording the before/after estimate. State the never-DDL invariant.
5. **Surfacing**: optimization plan badges + weekly report hit-rate.

### Step 2: Implement the key function

`recommendation-key.ts`:

```ts
export interface RecommendationIdentity {
  hostId: number
  category: string
  title: string
  detail?: string
}
/** Deterministic key that ignores volatile numbers in the text. */
export function recommendationKey(input: RecommendationIdentity): string
```

Implementation: normalize (trim, collapse whitespace, lowercase category, strip numeric literals and durations), then a stable hash (use the existing hash helper if the repo has one: `rg -n 'sha256|createHash' apps/dashboard/src/lib | head`). Document the collision trade-off.

**Verify**: test that the same recommendation with different metric values yields the same key; different hosts/categories differ; a changed recommendation sentence differs. `bun test src/lib/findings --isolate` → pass.

### Step 3: Report open questions

List what the build plan still needs (migration, route guards, UI, retention).

**Verify**: `cd apps/dashboard && pnpm run build` → exit 0.

## Test plan

`recommendation-key.test.ts`: stability across volatile numbers, host/category separation, whitespace normalization, and one collision note.

## Done criteria

- [ ] Design note answers all five questions with recommendations
- [ ] `recommendationKey` is deterministic and tested
- [ ] Nothing is persisted or executed
- [ ] Build and targeted tests pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- Findings carry no field stable enough to identify a recommendation (report which fields are missing).
- Hashing would require a new dependency (use WebCrypto or an existing helper instead; report if neither works).

## Maintenance notes

- The key is a public contract once the build plan stores it; changing the normalization later fragments history.
