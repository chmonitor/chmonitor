# Plan 205: Probe the metric_log schema across the audit matrix

> **Executor instructions**: This is a one-shot diagnostic. Make exactly the change below, commit, and report. Do not try to fix anything else.
>
> **Drift check (run first)**: `git log --oneline -1 origin/feat/metric-log-page`
> and confirm the metric-log config still exists at
> `apps/dashboard/src/lib/query-config/system/metric-log.ts`.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW (temporary probe on a PR branch)
- **Depends on**: PR #4479
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`system.metric_log`'s columns differ across the four audit versions and the repo has no schema dump for this table. Guessing produced two failed fixes on PR #4479. One probe query per version prints the real column list in its error message, which ends the guessing.

## Steps

### Step 1: Branch

`git fetch origin && git checkout -b fix/metric-log-schema-probe origin/feat/metric-log-page`

### Step 2: Temporary probe SQL

In `apps/dashboard/src/lib/query-config/system/metric-log.ts`, replace the `sql` value with:

```sql
SELECT throwIf(1, arrayStringConcat(groupArray(concat(name, ':', type)), ' | ')) AS probe
FROM system.columns WHERE database = 'system' AND table = 'metric_log'
```

Keep `optional: true`, `tableCheck: 'system.metric_log'`, `columns` and everything else unchanged. Add a comment `// TEMPORARY probe (plan 205): read the real columns from the CI error, then revert.`

**Verify**: `cd apps/dashboard && bun test src/lib/query-config --isolate` → pass (the config is well-formed).

### Step 3: Commit

Commit `chore(system): probe metric_log columns (temporary)` on the probe branch. Do NOT push.

## Done criteria

- [ ] Probe branch has exactly one commit touching only `metric-log.ts`
- [ ] Query-config tests pass

## STOP conditions

- The config file no longer exists on the branch (report).

## Maintenance notes

The reviewer pushes this to the PR branch, reads the per-version defect lines, and then writes the final versioned SQL; the probe is reverted in that final commit.
