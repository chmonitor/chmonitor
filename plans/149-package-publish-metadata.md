# Plan 149: Resolve the `@chm/*` publish metadata (internal-only by default)

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- packages/*/package.json`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: LOW-MED (metadata only; licensing needs human sign-off)
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Ten workspace packages advertise themselves as publishable npm packages
(`"private": false`, `publishConfig.access: public`, `main` pointing at raw
TypeScript), but the repo has no publish pipeline, no per-package README (except
`sql-builder`, whose example uses an internal `@/lib/...` path), and nine declare
`"license": "MIT"` while the repository is GPL-3.0. The maintainers' own note
(`docs/knowledge/monorepo-refactor.md:181-184`) records this as an open product
decision: "nothing in the tree declares a publish intent". Today the metadata
and the intent disagree, and an accidental `npm publish` would ship a
half-formed package with contradictory licensing.

**Recommended default: internal-only** (`private: true`, no `publishConfig`).
Publishing is a product decision; making the packages private is reversible and
prevents the accidental-publish failure. If the operator wants to publish, STOP
and do option B instead.

## Current state

- `packages/sql-builder/package.json`:
  ```json
  "private": false,
  "main": "./src/index.ts",
  "license": "MIT",
  "publishConfig": { "access": "public" }
  ```
- Same shape in `packages/{billing-webhook-core,clickhouse-client,logger,mcp-server,postgres-client,pricing,query-advisor-core,site-nav,types}`.
  (`clickhouse-client` also exports subpaths from `src/`.)
- Root `LICENSE` is GNU GPL v3; README says GPL-3.0.
- `docs/knowledge/monorepo-refactor.md:181-184` records the open decision.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Check for a publish pipeline | `rg -n 'npm publish|pnpm publish|changeset' package.json .github/workflows/ scripts/` | only unrelated matches (record them) |
| Check registry state | `npm view @chm/sql-builder version` | `E404` (never published) |
| Lint | `pnpm exec biome check packages/*/package.json` | exit 0 |
| Workspace still resolves | `pnpm -r exec node -e "require.resolve('@chm/types/package.json')"` | exit 0 |

`npm view` needs network; if it is unavailable, record `pending` and continue only with option A's manifest edits (they do not require the registry).

## Scope

**In scope**:
- The ten `packages/*/package.json` metadata fields (`private`, `publishConfig`).
- `docs/knowledge/monorepo-refactor.md` (the decision paragraph only).

**Out of scope**:
- `license` fields and any LICENSE file (needs human/legal sign-off).
- Adding build outputs, READMEs, or a publish workflow (that is option B).
- `main`/`exports` fields (consumed via source by the apps).

## Git workflow

- Branch: `chore/packages-internal-only`
- Conventional commit, e.g. `chore(packages): mark @chm packages internal-only`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Confirm there is no publish pipeline

Run the `rg` above and `npm view @chm/sql-builder version`.

- If a publish workflow or a published version exists: **STOP** and report (the
  decision is already made in the other direction).
- Otherwise continue.

**Verify**: no publish step in `.github/workflows/`; registry returns 404 or is unreachable.

### Step 2: Mark the packages internal-only

For each of the ten packages, change:

```json
"private": false,
...
"publishConfig": { "access": "public" }
```

to `"private": true` and remove the whole `publishConfig` block. Do not touch
`license`, `main`, `exports`, `files`, or anything else.

**Verify**:
`rg -n '"private": false|publishConfig' packages/*/package.json` → no match;
`rg -c '"private": true' packages/*/package.json` → 10 files with 1 each.

### Step 3: Record the decision

Rewrite `docs/knowledge/monorepo-refactor.md:181-184` to say: the metadata was
resolved to internal-only on 2026-12-09 (plan 149); publishing `@chm/*` would
need its own plan covering build outputs, per-package docs, license alignment,
and a release pipeline. Keep the "product decision" framing for option B.

**Verify**: `rg -n 'internal-only' docs/knowledge/monorepo-refactor.md` → one match.

### Step 4: Prove nothing broke

**Verify**: `pnpm install --lockfile-only` → exit 0 and `git diff --stat pnpm-lock.yaml` shows no change (a `private` flag does not affect resolution); `pnpm exec biome check packages/*/package.json` → exit 0.

## Test plan

Manifest-metadata change. The guards are the `rg` assertions plus the lockfile
no-op. No new test files; workspace resolution is exercised by the existing
suite in CI.

## Done criteria

- [ ] No `packages/*/package.json` has `"private": false` or `publishConfig`
- [ ] `pnpm install --lockfile-only` exits 0 with no lockfile diff
- [ ] `pnpm exec biome check packages/*/package.json` exits 0
- [ ] The knowledge note records the decision
- [ ] `git status --short` lists only package manifests and the note

## STOP conditions

- Any `@chm/*` package is already published to npm, or a publish workflow exists.
- The operator has expressed an intent to publish (then write option B as a separate plan; do not proceed).
- Removing `publishConfig` changes lockfile resolution.

## Maintenance notes

- If the project later decides to publish, that plan must: add per-package
  READMEs, emit JS+d.ts build outputs (today `main` is `src/index.ts`), align the
  license with the repo (GPL-3.0) or get an explicit MIT exception, and wire a
  release pipeline (release-please already versions the repo).
- Reviewer: confirm the diff is metadata-only and the `license` fields are unchanged.
