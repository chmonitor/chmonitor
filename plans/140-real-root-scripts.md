# Plan 140: Make the root pnpm scripts run the real apps

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. The reviewer maintains `plans/README.md`; do not
> edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- package.json .husky/pre-commit turbo.json pnpm-workspace.yaml`
> If any in-scope file changed since this plan was written, compare the "Current
> state" excerpts against the live files before proceeding; on a mismatch,
> treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW-MED
- **Depends on**: none
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The root scripts are the commands `AGENTS.md`, `CONTRIBUTING.md`, `TESTING.md`
and CI agent prompts tell people and agents to run as their validation gate.
Today they validate almost nothing: the root pnpm workspace only contains
`apps/mcp` and `packages/*`, so `pnpm run build` executes **zero** tasks,
`pnpm run dev` starts only the MCP wrangler worker (not the dashboard), and
`pnpm run test` / `pnpm run type-check` cover two packages while never touching
`apps/dashboard` (the product) or its ~1000 test files. A green "build" is
therefore meaningless, and agents are told to trust it.

After this plan, each root script runs the same thing a developer would expect:
the dashboard for `dev`/`build`/`test`/`type-check`, plus the workspace packages,
while the old workspace-only behaviour stays available under explicit
`*:workspace` names.

## Current state

- `pnpm-workspace.yaml:1-3`:
  ```yaml
  packages:
    - apps/mcp
    - packages/*
  ```
  Every other app (`apps/dashboard`, `apps/docs`, `apps/landing`, `apps/blog`,
  `apps/cloud-hooks`, ...) is its own isolated workspace root.
- `package.json:14-56` (root scripts, relevant subset):
  ```json
  "dev": "turbo run dev",
  "build": "turbo run build",
  "start": "cd apps/dashboard && pnpm run start:node",
  "type-check": "turbo run type-check",
  "test": "turbo run test",
  "test:unit": "cd apps/dashboard && pnpm run test",
  "test:packages": "bun test packages --isolate --coverage ..."
  ```
  `start` is already correct; the other four are not.
- Task providers in the root workspace (verified): no package defines `build`;
  only `apps/mcp` defines `dev` (`wrangler dev`); only
  `packages/billing-webhook-core` and `packages/query-advisor-core` define
  `test` and `type-check` (`tsc --noEmit`).
- `apps/dashboard/package.json:10-39` defines the real app scripts, e.g.
  `"dev": "vite dev"`, `"build": "vite build && tsc --noEmit"`,
  `"type-check": "tsc --noEmit"`, `"test": "bun test src/ --parallel=4"`.
  `apps/dashboard` installs in isolation (`apps/dashboard/README.md:127-137`:
  own `pnpm-lock.yaml` and `pnpm-workspace.yaml`).
- `.husky/pre-commit:14-17` deliberately runs the workspace-only type-check:
  ```sh
  # Root `type-check` (turbo) covers only the root workspace packages, NOT
  # apps/dashboard: that app needs a generated routeTree, so CI type-checks it.
  echo "📝 Running root workspace type-check (not apps/dashboard)..."
  pnpm run type-check
  ```
  If the root script becomes complete, this hook must call the
  `*:workspace` alias instead, or every commit becomes slow and fails on a
  fresh clone (missing generated `routeTree.gen.ts`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Root install | `pnpm install` | exit 0 |
| Dashboard install (only if its `node_modules` is missing) | `cd apps/dashboard && pnpm install --frozen-lockfile` | exit 0 |
| Real build | `pnpm run build` | exit 0, Vite build output then `tsc` with no errors |
| Workspace typecheck | `pnpm run type-check:workspace` | exit 0 |
| Workspace tests | `pnpm run test:workspace` | exit 0, 2 package suites |
| Lint | `pnpm run lint` | exit 0 |
| Hook syntax | `sh -n .husky/pre-commit` | exit 0, no output |

## Scope

**In scope** (the only files you may modify):
- `package.json` (root, scripts block only)
- `.husky/pre-commit`

**Out of scope** (do NOT touch, even though they look related):
- `apps/dashboard/package.json` — its scripts are already correct.
- `turbo.json` and `pnpm-workspace.yaml` — the workspace topology is a separate
  decision.
- Any documentation file — the doc updates are plan 141, which depends on this
  plan's final script names.
- `.github/workflows/**` — CI already calls app-local scripts and must not be
  rewired here.

## Git workflow

- Branch: `fix/real-root-scripts`
- Commit style matches the repo (`git log`): conventional commits, e.g.
  `fix(dx): make root pnpm scripts run the real apps`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add real delegating root scripts

In root `package.json`, replace exactly these four lines in `"scripts"`:

```json
"dev": "turbo run dev",
"build": "turbo run build",
"type-check": "turbo run type-check",
"test": "turbo run test",
```

with:

```json
"dev": "cd apps/dashboard && pnpm run dev",
"dev:mcp": "pnpm --dir apps/mcp run dev",
"build": "turbo run build && cd apps/dashboard && pnpm run build",
"build:workspace": "turbo run build",
"type-check": "turbo run type-check && cd apps/dashboard && pnpm run type-check",
"type-check:workspace": "turbo run type-check",
"test": "turbo run test && cd apps/dashboard && pnpm run test",
"test:workspace": "turbo run test",
```

Keep every other script unchanged (including `start`, `test:unit`,
`test:packages`, `build:docs`, `build:landing`).

**Verify**:
`node -e "const s=require('./package.json').scripts; const ok = s.dev==='cd apps/dashboard && pnpm run dev' && s.build.includes('apps/dashboard') && s['type-check'].includes('apps/dashboard') && s.test.includes('apps/dashboard') && s['type-check:workspace']==='turbo run type-check' && s['build:workspace']==='turbo run build' && s['test:workspace']==='turbo run test' && s['dev:mcp']; if(!ok) process.exit(1); console.log('scripts OK')"` → prints `scripts OK`, exit 0.

### Step 2: Keep the pre-commit hook fast and green on fresh clones

In `.husky/pre-commit`, replace:

```sh
# Root `type-check` (turbo) covers only the root workspace packages, NOT
# apps/dashboard: that app needs a generated routeTree, so CI type-checks it.
echo "📝 Running root workspace type-check (not apps/dashboard)..."
pnpm run type-check
```

with:

```sh
# Workspace-only type-check: apps/dashboard needs a generated routeTree, so
# CI type-checks it. Root `type-check` covers the dashboard too (plan 140).
echo "📝 Running root workspace type-check (not apps/dashboard)..."
pnpm run type-check:workspace
```

**Verify**: `sh -n .husky/pre-commit` → exit 0. Then
`rg -n 'type-check:workspace' .husky/pre-commit` → one match.

### Step 3: Prove the scripts really run

**Verify** (dashboard deps must exist; install them first only if
`apps/dashboard/node_modules` is missing):

- `pnpm run type-check:workspace` → exit 0.
- `pnpm run test:workspace` → exit 0, both package suites pass.
- `pnpm run build` → exit 0. Expected tail: Vite build output for the dashboard
  followed by a clean `tsc --noEmit`. This is the command that used to do
  nothing; it MUST now produce build output.
- `pnpm run lint` → exit 0.

Do NOT run `pnpm run test` (the full dashboard suite) as part of this plan;
CI owns it and it is slow. Do NOT leave `pnpm run dev` running.

## Test plan

This is a scripts-only change; the verification commands above are the tests.
No new test files. The regression this prevents (`build` silently doing nothing)
is covered by the `node -e` assertion in Step 1 plus a real `pnpm run build` in
Step 3.

## Done criteria

All must hold:

- [ ] `node -e` assertion from Step 1 prints `scripts OK`
- [ ] `pnpm run build` exits 0 and emits dashboard build output
- [ ] `pnpm run type-check:workspace` exits 0
- [ ] `pnpm run test:workspace` exits 0
- [ ] `pnpm run lint` exits 0
- [ ] `sh -n .husky/pre-commit` exits 0
- [ ] `git status --short` lists only `package.json` and `.husky/pre-commit`

## STOP conditions

Stop and report (do not improvise) if:

- `apps/dashboard/node_modules` is missing and `pnpm install --frozen-lockfile`
  inside `apps/dashboard` fails.
- `pnpm run build` fails with pre-existing dashboard type errors that are
  unrelated to this change (they existed before you touched anything).
- The drift check shows `package.json` or `.husky/pre-commit` changed since
  `3e7e48dda` in a way that contradicts the excerpts above.
- Making the root scripts real appears to require touching a CI workflow.

## Maintenance notes

- If a new app joins the root workspace later, decide explicitly whether the
  root scripts should include it; the `*:workspace` aliases are the escape
  hatch for "root workspace only".
- CI workflows intentionally call app-local scripts (`cd apps/dashboard && ...`);
  do not rewire them to root scripts.
- A reviewer should scrutinize: that no script was dropped, that `start` is
  untouched, and that the hook still avoids the dashboard type-check.
