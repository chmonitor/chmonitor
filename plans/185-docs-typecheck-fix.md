# Plan 185: Make apps/docs's own type-check green

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git log --oneline -1 chore/type-check-coverage` must start with `5f8220f4e`
> (the plan-142 commit that adds the docs CI step). Anything else is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S-M
- **Risk**: LOW-MED
- **Depends on**: plan 142 (branch `chore/type-check-coverage`)
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Plan 142 wires `pnpm run types:check` into the docs CI job, but the docs app's own type-check currently exits 2 with 14 errors. Pushing that step as-is turns docs PRs red. This plan fixes the errors so the gate can land green.

## Current state

After `cd apps/docs && pnpm run build && pnpm run types:check`, the errors are:

- 12 × `TS2307 Cannot find module 'bun:test'` in `*.test.ts(x)` files
  (apps/docs has no bun types).
- `src/lib/robots-response.test.ts(23,40): TS7006 Parameter 'host' implicitly has an 'any' type`
- `src/start.ts(52,3): TS2345` — the middleware's `{ response: Response }`
  return is not assignable to `RequestServerFn`.

Config: `apps/docs/tsconfig.json` includes `**/*.ts(x)` (tests too) with
`types: ["vite/client", "@cloudflare/workers-types"]`; `apps/docs/src/start.ts:51-59`
returns `{ response: robotsResponse(...) }` from a `createMiddleware().server`
callback.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Build docs | `cd apps/docs && pnpm run build` | exit 0 |
| Type-check docs | `cd apps/docs && pnpm run types:check` | exit 0, no errors |
| Docs tests | `cd apps/docs && pnpm test` | pass |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `apps/docs/package.json` (devDependency only)
- `apps/docs/tsconfig.json`
- `apps/docs/pnpm-lock.yaml`
- `apps/docs/src/start.ts`
- `apps/docs/src/lib/robots-response.test.ts`

**Out of scope**:
- Any other docs source file, any dashboard file.

## Git workflow

- Create `fix/docs-typecheck` from `chore/type-check-coverage`.
- Conventional commit: `chore(docs): make the docs app type-check clean`
- No push, no PR.

## Steps

### Step 1: Give the docs tests bun types

Add `@types/bun` (the version matching the repo's bun 1.4.x; check what `apps/dashboard` or the root resolves: `rg -n '@types/bun|bun-types' apps/dashboard/package.json pnpm-lock.yaml | head`) to `apps/docs` devDependencies and add `"bun"` to the `types` array in `apps/docs/tsconfig.json`. Run `cd apps/docs && pnpm install`.

**Verify**: `cd apps/docs && pnpm run types:check` → the 12 `bun:test` errors are gone.

### Step 2: Fix the implicit any

In `robots-response.test.ts:23`, annotate the `host` parameter (it is a string) or type the callback that provides it.

**Verify**: the TS7006 error is gone.

### Step 3: Fix start.ts

Inspect `apps/docs/src/start.ts:51-90` and the installed
`@tanstack/react-start` types for the server-middleware return contract
(`rg -n 'RequestServerFn' apps/docs/node_modules/@tanstack/react-start* -g '*.d.ts' | head`). The likely correct shape is returning the `Response` (or calling `next(...)`), not `{ response }`.
Apply the minimal type-correct fix that preserves behavior: the robots response must still be returned for `/robots.txt`.

**Verify**: `cd apps/docs && pnpm run build && pnpm run types:check` → exit 0, no errors.

**STOP** if the fix would change runtime behavior (e.g. the middleware must keep `{ response }` and the types disagree) — report the exact mismatch instead.

### Step 4: Regression

**Verify**: `cd apps/docs && pnpm test` → pass; `pnpm exec biome check` on changed files → exit 0.

## Done criteria

- [ ] `cd apps/docs && pnpm run build && pnpm run types:check` exits 0
- [ ] `pnpm test` in apps/docs passes
- [ ] robots.txt behavior unchanged (the middleware still returns it)
- [ ] Only in-scope files changed

## STOP conditions

- The `start.ts` error needs a runtime change to fix.
- Adding `@types/bun` introduces type conflicts with `@cloudflare/workers-types` (report the conflicting globals).
- The docs build itself fails.

## Maintenance notes

- Once green, plan 142's docs CI step becomes a real gate; new docs tests must type-check.
- Reviewer: confirm `pnpm-lock.yaml` in apps/docs changed only for the new devDependency.
