# Plan 143: Single-source the dashboard version instead of hardcoding 0.2.0

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/routes/api/version.ts apps/dashboard/src/lib/ai/agent/provider-chat-model.ts apps/dashboard/src/lib/whats-new/app-version.ts docs/content/reference/environment-variables.mdx`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The public `GET /api/version` endpoint and the AI-agent attribution metadata
both report `0.2.0` while the product is `0.3.12`. The real version already
exists in one place (`apps/dashboard/src/package.json`, read by
`lib/whats-new/app-version.ts`), so these two paths are just stale copies.
Operators and support cannot tell which build is running from the API, and
agent attribution is wrong.

## Current state

- `apps/dashboard/src/lib/whats-new/app-version.ts` (the single source):
  ```ts
  import packageInfo from '@/package.json'
  /** Running dashboard version from `apps/dashboard/src/package.json`. */
  export const APP_VERSION: string = packageInfo.version
  ```
- `apps/dashboard/src/package.json:3` → `"version": "0.3.12"`.
- `apps/dashboard/src/routes/api/version.ts:5-15`:
  ```ts
  // App version (the CH version() query is deferred to a CH-querying route).
  // Overridable via env.
  const APP_VERSION = '0.2.0'
  ...
  GET: () => {
    const bindings = env as Record<string, string | undefined>
    return Response.json({ ui: bindings.APP_VERSION ?? APP_VERSION })
  },
  ```
- `apps/dashboard/src/lib/ai/agent/provider-chat-model.ts:39`:
  `export const DEFAULT_APP_VERSION = '0.2.0'`, used at `:78`:
  `version: process.env.APP_VERSION || DEFAULT_APP_VERSION,`.
- `docs/content/reference/environment-variables.mdx:630` documents
  `APP_VERSION` with default `0.2.0`.
- Note: root `package.json` and `apps/dashboard/package.json` still say
  `0.3.0`; that is release tooling's business, not this plan's.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Dashboard build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Dashboard typecheck | `cd apps/dashboard && pnpm run type-check` | exit 0 |
| Targeted test | `cd apps/dashboard && bun test src/lib/ai/agent/__tests__/clickhouse-agent-openrouter.test.ts --isolate` | pass |
| Docs data regen | `bun scripts/gen-docs-data.ts` | exit 0, `docs/content/_data/env-vars.json` updated |
| Docs data sync test | `bun test tests/repo/docs-data-sync.test.ts` | pass |

## Scope

**In scope**:
- `apps/dashboard/src/routes/api/version.ts`
- `apps/dashboard/src/lib/ai/agent/provider-chat-model.ts`
- `docs/content/reference/environment-variables.mdx` (the `APP_VERSION` row only)
- `docs/content/_data/env-vars.json` (generated)
- `tests/repo/app-version-single-source.test.ts` (create)

**Out of scope**:
- `apps/dashboard/src/lib/whats-new/app-version.ts` (already correct)
- Any `package.json` version field
- Other `0.2.0` strings in docs pages or `server.json` (registry bumps are manual)

## Git workflow

- Branch: `fix/single-source-app-version`
- Conventional commit, e.g. `fix(dashboard): report the real app version from one source`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Use the real version in the API route

In `apps/dashboard/src/routes/api/version.ts`, delete the local
`const APP_VERSION = '0.2.0'` and add:

```ts
import { APP_VERSION } from '@/lib/whats-new/app-version'
```

Keep the env override exactly as `bindings.APP_VERSION ?? APP_VERSION` and
keep the route shape unchanged.

**Verify**: `rg -n "0\.2\.0" apps/dashboard/src/routes/api/version.ts` → no match; `rg -n "whats-new/app-version" apps/dashboard/src/routes/api/version.ts` → one match.

### Step 2: Use the real version for agent attribution

In `apps/dashboard/src/lib/ai/agent/provider-chat-model.ts`:
- Delete `export const DEFAULT_APP_VERSION = '0.2.0'`.
- Import `APP_VERSION` from `@/lib/whats-new/app-version`.
- Change `:78` to `version: process.env.APP_VERSION || APP_VERSION,`.
- If `DEFAULT_APP_VERSION` is imported elsewhere, update those importers
  (`rg -n DEFAULT_APP_VERSION apps/dashboard/src`) to use `APP_VERSION`.
  If any importer is outside the dashboard's `lib/ai` tree, STOP and report.

**Verify**: `rg -n "DEFAULT_APP_VERSION|0\.2\.0" apps/dashboard/src/lib/ai/agent/provider-chat-model.ts` → no match.

### Step 3: Fix the env-var docs and regenerate the data

In `docs/content/reference/environment-variables.mdx`, update only the
`APP_VERSION` row: describe it as "overrides the built-in dashboard version
(read from the app package) for `GET /api/version` and attribution metadata",
and drop the `0.2.0` default.

Then run `bun scripts/gen-docs-data.ts` and confirm only `APP_VERSION`-related
lines changed in `docs/content/_data/env-vars.json`
(`git diff docs/content/_data/env-vars.json`).

**Verify**: `rg -n "0\.2\.0" docs/content/reference/environment-variables.mdx docs/content/_data/env-vars.json` → no match for the `APP_VERSION` entry; `bun test tests/repo/docs-data-sync.test.ts` → pass.

### Step 4: Add the regression test

Create `tests/repo/app-version-single-source.test.ts` (bun:test, following
`tests/repo/markdown-links.test.ts` for file-walking style). It must assert:

1. `apps/dashboard/src/routes/api/version.ts` and
   `apps/dashboard/src/lib/ai/agent/provider-chat-model.ts` contain no literal
   `'0.2.0'` and both import from `whats-new/app-version`.
2. `apps/dashboard/src/lib/whats-new/app-version.ts` reads its version from
   `@/package.json` (i.e. `packageInfo.version`), so the source stays single.

Read files with `node:fs` and repo-root-relative paths resolved from
`fileURLToPath(new URL('../../', import.meta.url))` (the repo's test convention;
see `tests/repo/markdown-links.test.ts`).

**Verify**: `bun test tests/repo/app-version-single-source.test.ts` → 1–3 tests pass. Then prove it can fail: temporarily re-add `const APP_VERSION = '0.2.0'` to `version.ts`, run the test, confirm it fails, and revert the temporary change.

## Test plan

- New: `tests/repo/app-version-single-source.test.ts` (red on the old code, green after).
- Existing: `apps/dashboard/src/lib/ai/agent/__tests__/clickhouse-agent-openrouter.test.ts`
  (it manipulates `process.env.APP_VERSION`; must still pass).

## Done criteria

- [ ] `cd apps/dashboard && pnpm run build` exits 0
- [ ] `cd apps/dashboard && pnpm run type-check` exits 0
- [ ] `bun test tests/repo/app-version-single-source.test.ts` passes
- [ ] `bun test tests/repo/docs-data-sync.test.ts` passes
- [ ] `cd apps/dashboard && bun test src/lib/ai/agent/__tests__/clickhouse-agent-openrouter.test.ts --isolate` passes
- [ ] `rg -n "0\.2\.0" apps/dashboard/src/routes/api/version.ts apps/dashboard/src/lib/ai/agent/provider-chat-model.ts` → no match
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- `@/lib/whats-new/app-version` cannot be imported in the Worker runtime
  (build error about JSON imports) — report instead of duplicating the version.
- `DEFAULT_APP_VERSION` has importers outside `apps/dashboard/src/lib/ai`.
- The docs generator rewrites unrelated entries (then revert and report).

## Maintenance notes

- The single source is `apps/dashboard/src/package.json`, bumped by
  release-please. Never hardcode a version in a route or prompt again; the new
  repo test enforces it.
- Reviewer: check the env override still wins (`APP_VERSION` binding), and that
  the attribution test's env manipulation still restores the original value.
