# Plan 158: Get the shared packages to a clean `tsc --noEmit` baseline

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- tsconfig.base.json packages apps/mcp`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: L
- **Risk**: MED (tsconfig changes affect editors and the dashboard build graph)
- **Depends on**: none. Plan 142 depends on THIS plan.
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Plan 142 adds a `type-check` script to every workspace package so the pre-commit
hook and CI actually check them. An executor run on 2026-12-09 showed that the
check is red on `main` today: roughly 680 errors across 8 packages (411
`clickhouse-client`, 191 `mcp-server`, 38 `apps/mcp`, 16 `sql-builder`, 7
`pricing`, 6 `logger`, 5 `postgres-client`, 4 `types`). Most are systemic (test
files compiled without bun/node types, `process`/`require` without node types),
not per-file typos. Gating before this baseline is green would block every
commit; that is why plan 142 was stopped.

After this plan, `pnpm -r exec tsc --noEmit` exits 0, so plan 142 can wire the
gate.

## Current state

- `tsconfig.base.json` sets `strict`, `noEmit`, `moduleResolution: bundler`,
  `jsx: react-jsx` and **no `types`** array; `lib` is `dom` + `esnext`.
- Every package `tsconfig.json` looks like `packages/sql-builder/tsconfig.json`:
  ```json
  {
    "extends": "../../tsconfig.base.json",
    "compilerOptions": { "outDir": "./dist", "rootDir": "./src" },
    "include": ["src/**/*"]
  }
  ```
  so `*.test.ts` files are compiled without `bun:test` types.
- Representative errors from the 2026-12-09 run (re-measure, do not trust the counts):
  - `packages/clickhouse-client/src/__tests__/clickhouse-fetch.test.ts(1,66): TS2307: Cannot find module 'bun:test'`
  - `packages/clickhouse-client/src/attribution/scope.ts(87,15): TS2591: Cannot find name 'process'`
  - `packages/clickhouse-client/src/clickhouse/clickhouse-client.ts(69,7): TS2322` (duplicate private `SettingsMap` record between `@clickhouse/client` and `@clickhouse/client-web`)
  - `packages/types/src/icon.ts: TS2503: Cannot find namespace 'React'`
  - `packages/sql-builder/src/builder.ts(477,33): TS2591: Cannot find name 'require'`
- `apps/dashboard` already solves this for itself with `bun-types` + `@types/node` (see `apps/dashboard/tsconfig.json`); packages have no equivalent.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Baseline (all workspace members) | `pnpm -r --no-bail exec tsc --noEmit 2>&1 \| tee /tmp/tsc-baseline.log` | see per-package error counts |
| Packages tests | `bun test packages --isolate` | all pass |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |
| Dashboard build (regression) | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**:
- `tsconfig.base.json` (only if the `exclude` approach below is chosen and no app
  outside `packages/`/`apps/mcp` extends it in a harmful way)
- `packages/*/tsconfig.json`, `packages/*/package.json` (types devDependencies only)
- `apps/mcp/tsconfig.json`, `apps/mcp/package.json`
- Source files with genuine type errors: start with
  `packages/clickhouse-client/src/attribution/*`,
  `packages/clickhouse-client/src/clickhouse/clickhouse-client.ts`,
  `packages/types/src/icon.ts`, `packages/sql-builder/src/builder.ts`

**Out of scope**:
- `apps/dashboard` (it already has its own type-check).
- Runtime behavior changes anywhere.
- Public API/type renames.

## Git workflow

- Branch: `chore/package-typecheck-baseline`
- Conventional commit, e.g. `chore(packages): give the shared packages a green type-check baseline`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Re-measure and group

Run the baseline command. Group errors by file and by root cause (missing
`bun:test`, missing `process`/`require`/node types, React namespace, duplicate
dependency type, real code bug). Record the table in your report.

**Verify**: `/tmp/tsc-baseline.log` exists; count per package with
`rg -c 'error TS' /tmp/tsc-baseline.log`.

### Step 2: Decide the gate's surface and configure types

1. Check who extends the base: `rg -l 'tsconfig.base.json' apps packages --glob 'tsconfig*.json'`.
2. If only workspace packages (and not `apps/dashboard`) extend it:
   add a shared exclude to `tsconfig.base.json`:
   ```json
   "exclude": ["**/*.test.ts", "**/*.test.tsx", "**/__tests__/**"]
   ```
   so the gate checks shipped source first. (Test-file type-checking is a
   follow-up; note it in the report.)
   If `apps/dashboard` extends the base, do NOT change the base; add the
   `exclude` to each package tsconfig instead.
3. For packages whose **source** uses node globals (`process`, `require`,
   `node:*`), add `@types/node` as a devDependency (match the version used by
   `apps/dashboard`) and `"types": ["node"]` to that package's tsconfig.
4. For packages whose source uses JSX/React types, add `@types/react` and
   `"types": ["react"]` (or fix the type to avoid React entirely, preferred).

Then run `pnpm install` at the root.

**Verify**: `pnpm -r --no-bail exec tsc --noEmit 2>&1 | rg -c 'error TS'` → a count
strictly lower than the baseline.

### Step 3: Fix the remaining real errors

Fix them one package at a time, smallest first (`types` → `logger` →
`postgres-client` → `pricing` → `sql-builder` → `clickhouse-client` →
`mcp-server` → `apps/mcp`). Each fix must be type-only:
- `SettingsMap` conflict: define a local alias for the settings record or cast at
  the single boundary in `clickhouse-client.ts`; do not change the exported API.
- `React` namespace: replace with a local structural type (e.g. `Record<string, string>`)
  unless the icon genuinely renders React elements; then add the type dependency.
- `require` in ESM: replace with the existing import, or `createRequire` from
  `node:module` with a type import.

After each package: `pnpm --filter <pkg> exec tsc --noEmit` → exit 0.

**Verify**: after the last package, `pnpm -r --no-bail exec tsc --noEmit` → exit 0
with no error lines.

### Step 4: Prove nothing regressed

**Verify**:
- `bun test packages --isolate` → all pass.
- `cd apps/dashboard && pnpm run build` → exit 0 (tsconfig changes must not
  affect the dashboard build).
- `pnpm exec biome check` on changed files → exit 0.

## Test plan

No new tests. The regression guards are the existing package suites plus the
dashboard build. `tsc --noEmit` at zero is the new baseline plan 142 will gate.

## Done criteria

- [ ] `pnpm -r --no-bail exec tsc --noEmit` exits 0
- [ ] `bun test packages --isolate` passes
- [ ] `cd apps/dashboard && pnpm run build` exits 0
- [ ] No runtime source change (only type annotations, tsconfig, devDependencies)
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- A fix requires changing runtime behavior or a public type signature.
- The error comes from a dependency's own broken types (note `skipLibCheck` is on, so this is unlikely).
- The baseline exceeds ~800 errors or a single package exceeds 500 after the tsconfig fixes (report the budget overrun instead of rewriting the package).
- `apps/dashboard` extends `tsconfig.base.json` and would be affected.

## Maintenance notes

- Plan 142 wires the scripts and the docs CI step (which must run after the docs build).
- Test files are excluded from this first gate on purpose; extending the gate to tests needs bun types in every package.
- Reviewer: check no `any` was introduced just to silence an error (`rg -n '\bany\b' <changed files>`), and no exported type changed.
