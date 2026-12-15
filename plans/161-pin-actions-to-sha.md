# Plan 161: Pin GitHub Actions to commit SHAs

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- .github/workflows .github/dependabot.yml`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Nearly every workflow references actions by mutable major tag (`actions/checkout@v7`, `oven-sh/setup-bun@v2`, ...). A tag can be moved or an action compromised (the tj-actions/changed-files class of incident), and these workflows run with repo tokens, cloud OIDC and release secrets. Pinning to a full commit SHA makes the executed code immutable; Dependabot already watches the `github-actions` ecosystem (`.github/dependabot.yml:4-9`), so pins still get update PRs.

## Current state

- `.github/workflows/*.yml` (24 workflows) use `uses: owner/action@vN` throughout, e.g. `.github/workflows/base.yml:94` `actions/checkout@v7`.
- `.github/dependabot.yml` already has a `github-actions` entry.
- Some references are local paths or docker images; inspect before rewriting:
  `rg -n 'uses:' .github/workflows | rg -v '@v[0-9]'`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Inventory | `rg -n 'uses:\s*[^#]+@v[0-9]' .github/workflows \| wc -l` | the baseline count |
| Resolve a tag | `gh api repos/<owner>/<repo>/git/ref/tags/<tag> --jq .object.sha` | 40-char SHA (dereference annotated tags via the `object.url` when `.object.type == 'tag'`) |
| YAML parse all | `bun -e "for (const f of new Bun.Glob('.github/workflows/*.yml').scanSync()) { Bun.YAML.parse(await Bun.file(f).text()) }; console.log('ok')"` | `ok` |
| Unpinned check | `rg -n 'uses:\s*[^#\n]+@v[0-9]' .github/workflows` | no match |

## Scope

**In scope**:
- `.github/workflows/*.yml` (`uses:` lines only)

**Out of scope**:
- `.github/dependabot.yml` (already configured; do not change it)
- Composite actions or local `./...` references
- Docker image references (`docker://...`)

## Git workflow

- Branch: `ci/pin-actions-to-sha`
- Conventional commit, e.g. `ci: pin GitHub Actions to commit SHAs`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Inventory

List every `uses:` with owner/repo and tag, and group by action so each action is
resolved once. Record the table in your report.

**Verify**: the inventory count matches `rg -c 'uses:' .github/workflows | ...` total.

### Step 2: Resolve tags to SHAs

For each unique `owner/repo@tag`:
- `gh api repos/<owner>/<repo>/git/ref/tags/<tag> --jq .object.sha`
- If `.object.type == 'tag'` (annotated), fetch that tag object's `object.sha`
  (the commit).

Keep a map `action@tag -> sha`.

**Verify**: every entry resolves to a 40-char hex SHA.

### Step 3: Rewrite the references

Replace `uses: owner/repo@vN` with `uses: owner/repo@<sha> # vN` (keep any
existing trailing comment style). Preserve indentation and all other content.
Do this file by file with an editor, not a blind sed over YAML.

**Verify**:
- `rg -n 'uses:\s*[^#\n]+@v[0-9]' .github/workflows` → no match.
- The YAML parse command → `ok`.
- The number of `uses:` lines is unchanged:
  `rg -c 'uses:' .github/workflows | awk -F: '{s+=$2} END {print s}'` → same total as Step 1.
- Spot-check one file: `rg -n 'uses:' .github/workflows/base.yml | head` → SHA + `# vN`.

## Test plan

Workflow-only change; the YAML parse and the count/unpinned checks are the tests.
No workflow logic changed, so no job should behave differently.

## Done criteria

- [ ] No `@vN` action reference remains
- [ ] Every `uses:` line has a SHA and a version comment
- [ ] All workflows parse as YAML; `uses:` count unchanged
- [ ] Only `.github/workflows/*.yml` modified
- [ ] `git status --short` lists only workflow files

## STOP conditions

- A tag cannot be resolved (network/gh failure): report the action and stop for that one; do not guess a SHA.
- A `uses:` is a local path (`./`) or `docker://`: leave it and note it.
- An action's tag points to a branch ref, not a tag: report and pin the resolved commit with a comment noting it.

## Maintenance notes

- Dependabot keeps SHA pins updated; a reviewer should confirm the PR still shows the version comment.
- New workflow steps must pin too; the unpinned check above is a one-command review gate.
