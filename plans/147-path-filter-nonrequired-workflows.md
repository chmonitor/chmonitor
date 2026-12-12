# Plan 147: Path-filter the non-required PR workflows

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- .github/workflows/a11y.yml .github/workflows/bundle-size.yml`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: dx
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`a11y` and `bundle-size` run the full dashboard install/build on **every**
pull request, including docs-only and landing-only PRs, and neither is a
required check. The repo already uses `dorny/paths-filter` in
`.github/workflows/cloudflare.yml:140-168` for exactly this. Filtering the
`pull_request` trigger keeps the signal on PRs that can change the dashboard
while stopping the waste. `push` to `main` stays unfiltered so main coverage
does not regress.

## Current state

- `.github/workflows/a11y.yml:3-8`:
  ```yaml
  on:
    push:
      branches:
        - main
    pull_request:
    workflow_dispatch:
  ```
- `.github/workflows/bundle-size.yml:3-8`: identical trigger block.
- Neither workflow is in the required-check set (AGENTS.md lists
  `unit-tests`, `dashboard`, `lint / lint` as required; `e2e-test`,
  `coverage-upload`, a11y and bundle-size are not).
- Path-filter exemplar, `cloudflare.yml:146-160`: `dorny/paths-filter@v4` with
  filters keyed on `apps/dashboard/**`, `packages/**`, `scripts/**`,
  `assets/**`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `package.json`, and the
  workflow file itself.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| YAML parse | `bun -e "console.log(Object.keys(Bun.YAML.parse(await Bun.file('.github/workflows/a11y.yml').text()).on))"` | prints `[ 'push', 'pull_request', 'workflow_dispatch' ]` |
| Static check | `rg -n -A10 'pull_request:' .github/workflows/a11y.yml .github/workflows/bundle-size.yml` | both show a `paths:` list |
| Lint | `pnpm exec biome check .github/workflows/a11y.yml .github/workflows/bundle-size.yml` | exit 0 or "no files were processed" for yml |

## Scope

**In scope**:
- `.github/workflows/a11y.yml` (trigger block only)
- `.github/workflows/bundle-size.yml` (trigger block only)

**Out of scope** (do NOT touch):
- `.github/workflows/test.yml` and `.github/workflows/ci.yml` — `test.yml`
  carries required jobs (a filtered workflow that never runs leaves a required
  check pending), and `ci.yml` is the shared Docker image build. Both need a
  job-level design, not a trigger filter. Record that in your report.
- Any job body, step, or env in the two in-scope workflows.

## Git workflow

- Branch: `ci/path-filter-nonrequired`
- Conventional commit, e.g. `ci: path-filter a11y and bundle-size on pull requests`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Filter the PR trigger in a11y.yml

Replace `pull_request:` with:

```yaml
  pull_request:
    paths:
      - 'apps/dashboard/**'
      - 'packages/**'
      - 'scripts/**'
      - 'assets/**'
      - 'pnpm-lock.yaml'
      - 'pnpm-workspace.yaml'
      - 'package.json'
      - '.github/workflows/a11y.yml'
```

Leave `push` and `workflow_dispatch` untouched.

**Verify**: `rg -n -A12 'pull_request:' .github/workflows/a11y.yml` → shows the paths list.

### Step 2: Same for bundle-size.yml

Apply the identical block, ending in `- '.github/workflows/bundle-size.yml'`.

**Verify**: `rg -n -A12 'pull_request:' .github/workflows/bundle-size.yml` → shows the paths list.

### Step 3: Parse both files

**Verify**:
`bun -e "for (const f of ['.github/workflows/a11y.yml','.github/workflows/bundle-size.yml']) { const on = Bun.YAML.parse(await Bun.file(f).text()).on; if (!on.pull_request.paths?.length) throw new Error(f); console.log(f, 'OK', on.push.branches) }"` → two `OK` lines, push still `[ 'main' ]`.

## Test plan

Workflow-only change; the parse check above is the test. GitHub evaluates the
filter on the next PR; this plan does not push, so no live run is expected here.

## Done criteria

- [ ] Both workflows parse and keep `push: branches: [main]` and `workflow_dispatch`
- [ ] Both PR triggers list the dashboard-related paths above
- [ ] No job body changed (`git diff` shows only the `on:` block)
- [ ] `git status --short` lists only the two workflows

## STOP or report

- A required check is discovered inside either workflow (check
  `.github/workflows/*.yml` for the job names) — then do not filter that
  workflow; report instead.
- YAML parse fails after the edit.

## Maintenance notes

- A skipped path-filtered workflow shows as "skipped", not success. Never filter
  a workflow that a branch-protection rule requires.
- If a dashboard deploy check later needs a11y or bundle-size as a gate, remove
  the filter or add a job-level conditional instead.
- Reviewer: confirm the diff is trigger-only.
