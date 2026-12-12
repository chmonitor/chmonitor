# Plan 148: Fix comments that describe a bun workspace and a Starlight docs app

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- .github/workflows/docs.yml .github/workflows/landing.yml .github/workflows/blog.yml .github/workflows/cloudflare.yml apps/dashboard/README.md`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: docs
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

The repo migrated to pnpm, but several workflow comments still tell readers the
apps are "outside the root bun workspace" with "own bun.lock". A developer (or
agent) following them looks for a `bun.lock` that does not exist and
misunderstands why turbo cannot see these apps. `docs.yml` also calls the docs
app "Astro Starlight" although it is Fumadocs on TanStack Start. Comments that
are confidently wrong cost more than missing comments.

## Current state

- `.github/workflows/docs.yml:3-6`: "Builds the standalone Astro Starlight docs
  app (apps/docs). It is intentionally outside the root bun workspace ...".
- `.github/workflows/landing.yml:3-5`: "... outside the root bun workspace ...".
- `.github/workflows/blog.yml:3-6`: "... outside the root bun workspace (like
  apps/landing and apps/docs) ...".
- `.github/workflows/cloudflare.yml`: `:622` "Built outside the bun workspace
  (own bun.lock)" (landing), `:761` "Built outside the bun workspace (own
  bun.lock in apps/docs/)" (docs), `:872` "Built outside the bun workspace (own
  bun.lock), like landing/docs" (blog).
- `apps/dashboard/README.md:135`: "Shared `@chm/*` packages are resolved from
  **source** (no `workspace:*`)", while
  `apps/dashboard/package.json:50-58` declares `"workspace:*"` for all nine
  shared packages. The isolation comes from the app's own
  `pnpm-workspace.yaml` (which pulls `../../packages/*`) and its own lockfile,
  not from omitting the protocol.
- Facts: package manager is pnpm 10.18 (`package.json:7`); each app has its own
  `pnpm-workspace.yaml` + `pnpm-lock.yaml`; `apps/docs` is Fumadocs + TanStack
  Start (`apps/docs/package.json:2-3`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Stale-phrase check | `rg -n 'bun workspace\|bun\.lock\|Astro Starlight' .github/workflows/docs.yml .github/workflows/landing.yml .github/workflows/blog.yml .github/workflows/cloudflare.yml` | no match |
| Dashboard claim check | `rg -n 'no `workspace:\*`' apps/dashboard/README.md` | no match |
| YAML parse | `bun -e "for (const f of ['.github/workflows/docs.yml','.github/workflows/landing.yml','.github/workflows/blog.yml','.github/workflows/cloudflare.yml']) Bun.YAML.parse(await Bun.file(f).text()); console.log('yaml ok')"` | `yaml ok` |

## Scope

**In scope** (comments/docs only):
- `.github/workflows/docs.yml`, `landing.yml`, `blog.yml`, `cloudflare.yml`
  (the cited comment lines only)
- `apps/dashboard/README.md:135` (one sentence)

**Out of scope**:
- Any workflow step, trigger, env, or command.
- `docs/knowledge/cluster-topology.md` (already correct: it states the current
  `src/` path and explains the pre-#1613 location as history).
- Other apps' READMEs.

## Git workflow

- Branch: `docs/fix-workspace-comments`
- Conventional commit, e.g. `docs: describe the pnpm workspaces, not a bun one`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Replace the bun-workspace comments

For each cited comment, keep the meaning but say pnpm, e.g.:

- docs.yml: "Builds the standalone docs app (apps/docs, Fumadocs on TanStack
  Start). It is intentionally outside the root pnpm workspace (see
  apps/docs/README.md), so it installs and builds on its own rather than via
  turbo."
- landing.yml / blog.yml / cloudflare.yml: "... outside the root pnpm workspace
  (its own `pnpm-lock.yaml` and `pnpm-workspace.yaml`) ...".

Do not change any executable line.

**Verify**: `rg -n 'bun workspace|bun\.lock|Astro Starlight' .github/workflows/docs.yml .github/workflows/landing.yml .github/workflows/blog.yml .github/workflows/cloudflare.yml` → no match.

### Step 2: Fix the dashboard README sentence

Rewrite `apps/dashboard/README.md:135` to say the app resolves `@chm/*` from
source through its own pnpm workspace (`workspace:*` in package.json, source
entries via tsconfig paths and Vite aliases), with the isolation coming from
its own lockfile and workspace file.

**Verify**: `rg -n 'no `workspace:\*`' apps/dashboard/README.md` → no match; `rg -n 'workspace:\*' apps/dashboard/README.md` → at least one match.

### Step 3: Parse the workflows

**Verify**: the YAML parse command above prints `yaml ok`.

## Test plan

Comment-only change; the YAML parse and the `rg` assertions are the guards. No
test files.

## Done criteria

- [ ] No `bun workspace` / `bun.lock` / `Astro Starlight` comment remains in the four workflows
- [ ] Dashboard README no longer claims the packages avoid `workspace:*`
- [ ] All four workflows still parse as YAML
- [ ] `git diff` contains comment/text lines only
- [ ] `git status --short` lists only the five in-scope files

## STOP conditions

- A "bun workspace" mention turns out to be true for a specific app (it has a
  `bun.lock`): report it instead of rewriting.
- Editing a comment forces a YAML structure change.

## Maintenance notes

- When an app joins or leaves a workspace, update these comments in the same PR.
- Reviewer: confirm the diff touches only comment lines (plus the README
  sentence) and no `run:`/`uses:`/`with:` values.
