# Plan 181: Keep the test-only helper directory out of the dashboard production build

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**: `git log --oneline -1 origin/test/sql-builder-mock-leak`
> must start with `00509cfdc`. Anything else is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: PR #4464
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The `dashboard` CI job on PR #4464 fails:
`src/test-utils/mock-sql-builder.ts(1,22): error TS2307: Cannot find module 'bun:test' or its corresponding type declarations.`
The dashboard's production `tsc` build includes `src` and excludes test files and `__tests__`, but not the new test-only `src/test-utils/` directory. Every other test helper in this app lives in an excluded location, so the build should not compile this one either.

## Current state

- `apps/dashboard/tsconfig.json:63-81`: `"include": ["src", "vite.config.ts"]`, and `exclude` has `**/*.test.ts`, `**/*.test.tsx`, `**/__tests__/**`, `**/__mocks__/**` (plus build dirs) — but not `src/test-utils`.
- `apps/dashboard/src/test-utils/mock-sql-builder.ts` exists only on the PR branch and is imported only by test files (`rg -n "test-utils" apps/dashboard/src --glob '!*.test.*' --glob '!*__tests__*'` → none on the branch).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Reproduce | `cd apps/dashboard && pnpm run build` | fails TS2307 before the fix |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Tools tests | `cd apps/dashboard && bun test src/lib/ai/agent/tools --isolate` | pass |

## Scope

**In scope**:
- `apps/dashboard/tsconfig.json` (the `exclude` array only)

**Out of scope**:
- Moving the helper or changing its importers.
- Any other tsconfig.

## Git workflow

- Create `fix/exclude-test-utils` from `origin/test/sql-builder-mock-leak`
  (never check out the PR branch itself).
- Conventional commit: `fix(dashboard): keep test-utils out of the production build`
- No push, no PR.

## Steps

### Step 1: Reproduce

`git checkout -b fix/exclude-test-utils origin/test/sql-builder-mock-leak`
then install deps if needed and run the dashboard build; confirm the TS2307 error.

### Step 2: Exclude the directory

Add `"src/test-utils/**"` to the `exclude` array in
`apps/dashboard/tsconfig.json` (next to `**/__tests__/**`).

**Verify**: `cd apps/dashboard && pnpm run build` → exit 0. Also
`bun test src/lib/ai/agent/tools --isolate` → pass (bun test ignores tsconfig
exclude, so the helper still runs).

### Step 3: Commit

**Verify**: `git status --short` clean after commit; one file changed.

## Done criteria

- [ ] Dashboard production build exits 0 on the branch
- [ ] Tool tests still pass
- [ ] Only `apps/dashboard/tsconfig.json` changed
- [ ] One commit

## STOP conditions

- Some non-test source imports from `src/test-utils` (report it; the helper would then need to be build-safe).
- The build still fails with a different error after the exclude (report it; do not fix unrelated errors).

## Maintenance notes

- `src/test-utils/**` is test-only by contract; production code must never import it.
