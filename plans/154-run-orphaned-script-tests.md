# Plan 154: Run the orphaned deploy and schema script tests in CI

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/package.json .github/workflows/test.yml`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Six test files under `apps/dashboard/scripts/` (~42 cases) plus the root
`scripts/deploy-worker.test.ts` and `scripts/ch-schema/*.test.ts` are outside
every runner glob. They test deploy projection, cron-trigger coupling and
post-deploy probe classification — exactly the failures that are silent in
production. They exist, pass, and never run in CI.

## Current state

- `apps/dashboard/package.json:28`: `"test": "bun test src/ --parallel=4"`.
- `.github/workflows/test.yml:79` runs that script (`pnpm run test` on PRs).
- Six unrun files:
  `apps/dashboard/scripts/{cron-triggers,deploy-defaults,smoke-prod-classify,verify-deploy-agent,verify-deploy-upstream,verify-deploy-workers}.test.ts`.
- Other unrun tests: `scripts/deploy-worker.test.ts`,
  `scripts/ch-schema/changelog-parser.test.ts`, `scripts/ch-schema/live-docs.test.ts`.
- `unit-tests` is the required check; its job in `test.yml` has the install
  steps at `:66-79`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Dashboard script tests | `cd apps/dashboard && bun test scripts --isolate` | all pass |
| Root script tests | `bun test scripts --isolate` | all pass |
| Contract test | `bun test tests/repo/orphaned-tests-covered.test.ts` | pass |
| YAML parse | `bun -e "Bun.YAML.parse(await Bun.file('.github/workflows/test.yml').text()); console.log('ok')"` | `ok` |

## Scope

**In scope**:
- `.github/workflows/test.yml` (add two steps in the `unit-tests` job)
- `tests/repo/orphaned-tests-covered.test.ts` (create)

**Out of scope**:
- The test files themselves (if one is red, STOP; do not fix it here).
- `apps/dashboard/package.json` (the `src/` script is intentional).

## Git workflow

- Branch: `test/run-orphaned-script-tests`
- Conventional commit, e.g. `test(ci): run the deploy and schema script tests`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Prove the suites are green locally

**Verify**:
- `cd apps/dashboard && bun test scripts --isolate` → all pass.
- `bun test scripts --isolate` (repo root) → all pass.

If either is red, STOP and report the failing file and assertion.

### Step 2: Add the CI steps

In `.github/workflows/test.yml`, in the `unit-tests` job, after the dashboard test step (`:79`), add:

```yaml
      - name: Run dashboard script tests
        working-directory: apps/dashboard
        run: bun test scripts --isolate

      - name: Run root script tests
        run: bun test scripts --isolate
```

**Verify**: `rg -n 'bun test scripts --isolate' .github/workflows/test.yml` → 2 matches; YAML parse command → `ok`.

### Step 3: Add the contract test

Create `tests/repo/orphaned-tests-covered.test.ts` (bun:test; follow
`tests/repo/markdown-links.test.ts` for repo-root resolution):

- Read `.github/workflows/test.yml` with `Bun.YAML.parse`.
- Serialize all `run:` strings in the job steps.
- Assert the two commands `bun test scripts --isolate` (dashboard, root) are present.
- Walk `apps/dashboard/scripts` and `scripts` for `*.test.ts` and assert each
  directory is covered by one of those commands (i.e. the commands exist; the
  dirs are non-empty).

**Verify**: `bun test tests/repo/orphaned-tests-covered.test.ts` → pass. Then
temporarily delete one of the CI steps, re-run the contract test, confirm it
fails, and restore the step.

## Test plan

- New: `tests/repo/orphaned-tests-covered.test.ts` (fails if the CI steps vanish).
- Existing: the orphaned suites now execute in the required `unit-tests` job.

## Done criteria

- [ ] Both suites pass locally
- [ ] `test.yml` contains both steps and parses
- [ ] Contract test passes and was shown to fail without a step
- [ ] `git status --short` lists only `test.yml` and the new test

## STOP conditions

- A script test is already failing on `main`: report it with output; do not
  wire a red suite into the required gate.
- `bun test scripts` at root picks up non-test helper files in a way that errors.

## Maintenance notes

- Any new `*.test.ts` under `scripts/` now runs automatically via the directory
  command; the contract test guards the wiring.
- Reviewer: confirm the added steps do not need secrets/environment (they run
  hermetically today).
