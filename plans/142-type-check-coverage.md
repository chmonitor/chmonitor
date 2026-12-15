# Plan 142: Make the type-check gate cover every workspace package and the docs app

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- packages .github/workflows/docs.yml apps/mcp/package.json pnpm-lock.yaml`
> On any in-scope change, compare the excerpts below against the live files;
> a mismatch is a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/158-package-typecheck-baseline.md (the gate is red until the baseline is clean)
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`turbo run type-check` is the gate the pre-commit hook and agents rely on, but
only two of the ten shared packages define a `type-check` script, so eight
packages (plus `apps/mcp`) are never type-checked. `apps/docs` defines
`types:check` but no CI workflow invokes it. A type error in a shared package
can therefore reach `main` and production while every advertised check is green.

## Current state

- Packages **with** `"type-check": "tsc --noEmit"`:
  `packages/billing-webhook-core/package.json:14`,
  `packages/query-advisor-core/package.json:14`.
- Packages **missing** the script (each has a `tsconfig.json` and already
  depends on `typescript`): `clickhouse-client`, `logger`, `mcp-server`,
  `postgres-client`, `pricing`, `site-nav`, `sql-builder`, `types`.
  Example, `packages/sql-builder/package.json`:
  ```json
  {
    "name": "@chm/sql-builder",
    ...
    "devDependencies": { "typescript": "^6.0.0" },
    "files": ["src", "tsconfig.json"],
    "license": "MIT",
    "publishConfig": { "access": "public" }
  }
  ```
- `apps/mcp/package.json:6-10` has only `deploy`, `dev`, `typegen`; it has a
  `tsconfig.json` but no `typescript` devDependency.
- `.github/workflows/docs.yml:28-62` installs, tests, and builds `apps/docs`
  (`working-directory: apps/docs`) but never runs `pnpm run types:check`, even
  though `apps/docs/package.json:15` defines
  `"types:check": "fumadocs-mdx && tsc --noEmit"`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Install (root) | `pnpm install` | exit 0; lockfile updated only if a manifest changed |
| Type-check all workspace members | `pnpm -r run type-check` | exit 0 for every package, no errors |
| Docs type-check | `cd apps/docs && pnpm run types:check` | exit 0 |
| Lint touched files | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- The 8 `packages/*/package.json` listed above.
- `apps/mcp/package.json`.
- `.github/workflows/docs.yml`.
- `pnpm-lock.yaml` (only the change caused by the `apps/mcp` devDependency).

**Out of scope**:
- `apps/dashboard` — already has `type-check` and a CI job.
- `apps/landing`, `apps/blog` (Astro `astro check` needs new deps in their own
  workspaces) and `apps/telemetry` (own workspace; see maintenance notes).
- Source files of any package, unless a type error is trivial (see Step 4).
- `turbo.json` / root scripts (plan 140).

## Git workflow

- Branch: `chore/type-check-coverage`
- Conventional commit, e.g. `chore(dx): type-check every workspace package and docs`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add the missing package scripts

For each of `packages/{clickhouse-client,logger,mcp-server,postgres-client,pricing,site-nav,sql-builder,types}/package.json`, add a `scripts` block (or extend the existing one) with:

```json
"scripts": {
  "type-check": "tsc --noEmit"
}
```

Keep JSON key order consistent with the existing files (Biome will format). Do
not change any other field.

**Verify**: `for f in packages/{clickhouse-client,logger,mcp-server,postgres-client,pricing,site-nav,sql-builder,types}/package.json; do rg -q '"type-check": "tsc --noEmit"' $f || echo "MISSING $f"; done` → no output.

### Step 2: Cover apps/mcp

In `apps/mcp/package.json`:
- Add `"type-check": "tsc --noEmit"` to `scripts`.
- Add `"typescript": "^6.0.0"` to `devDependencies` (match the root package's major).

Then run `pnpm install` at the repo root so `pnpm-lock.yaml` records the new
devDependency.

**Verify**: `rg -n '"type-check"|"typescript"' apps/mcp/package.json` → both present; `git diff --stat pnpm-lock.yaml` → only `apps/mcp`-related entries.

### Step 3: Gate docs type-check in CI

In `.github/workflows/docs.yml`, after the `Build` step
(`:61-62`) — NOT before it: `types:check` needs the build-generated route tree
and docs data — add:

```yaml
      - name: Type-check
        run: pnpm run types:check
```

**Verify**: `rg -n -A2 'name: Type-check' .github/workflows/docs.yml` → the step runs `pnpm run types:check` under `working-directory: apps/docs`.

### Step 4: Run the new gate and triage anything it finds

Run `pnpm -r run type-check` and `cd apps/docs && pnpm run types:check`.

- If everything exits 0: done.
- If a package reports **1–5 trivial errors** (missing type import, implicit
  any from a bad annotation, unused type), fix them inside that package with no
  runtime behavior change, and list each fix in your final report.
- If a package reports **more than 5 errors**, or any fix would change runtime
  behavior or require touching an out-of-scope app: STOP and report the package,
  the error count, and the first 10 errors. Do not attempt a broad refactor.

**Verify**: `pnpm -r run type-check` → exit 0 (or a STOP report).

## Test plan

No new test files. The gate itself is the test: each added script must exit 0,
and `.github/workflows/docs.yml` must invoke `types:check`. Existing package
tests must still pass: `bun test packages --isolate` → all pass.

## Done criteria

- [ ] Every `packages/*/package.json` and `apps/mcp/package.json` contains `"type-check": "tsc --noEmit"`
- [ ] `pnpm -r run type-check` exits 0
- [ ] `cd apps/docs && pnpm run types:check` exits 0
- [ ] `.github/workflows/docs.yml` contains the Type-check step
- [ ] `bun test packages --isolate` passes
- [ ] `pnpm exec biome check` on all changed files exits 0
- [ ] `git status --short` lists only in-scope files (plus `pnpm-lock.yaml`)

## STOP conditions

- A package's type-check fails with more than 5 errors, or the fix needs a
  runtime behavior change.
- Adding `typescript` to `apps/mcp` would change the deployed worker bundle
  (it must not: devDependency only).
- The docs `types:check` fails because `fumadocs-mdx` needs generated content
  that only the build produces — in that case report the correct ordering
  (type-check after build) instead of forcing it.

## Maintenance notes

- When a package gains a `type-check` script, `turbo run type-check` picks it
  up automatically. After plan 140 lands, root `pnpm run type-check` covers the
  dashboard too.
- `apps/telemetry` (own pnpm workspace) and the Astro apps (`landing`, `blog`)
  still have no type-check gate. `astro check` needs `@astrojs/check` +
  `typescript` in each app's own workspace; treat that as a separate plan.
- A reviewer should check the `apps/mcp` change is `devDependencies` only, and
  that no package's runtime `dependencies` moved.
