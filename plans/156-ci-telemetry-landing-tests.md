# Plan 156: Run the telemetry and landing test suites in CI

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/telemetry/package.json apps/landing/package.json .github/workflows/cloudflare.yml .github/workflows/landing.yml`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

`apps/telemetry` (public write-only telemetry endpoint) has an 820-line test
suite and `apps/landing` has 24 test files, but no workflow runs either. The
telemetry endpoint's body-size, hex-validation and rate-limit guarantees (plan
86) and landing's pricing/SEO copy are protected only by review.

## Current state

- `apps/telemetry/package.json:14`: `"test": "bun test src/ --isolate"`;
  `apps/telemetry/src/index.test.ts` exists.
- `.github/workflows/cloudflare.yml:515-542`: the telemetry job only installs and
  deploys with wrangler.
- `apps/landing/package.json:10`: `"test": "bun test"`.
- `.github/workflows/landing.yml:55-64`: install, build, verify structure, then
  the informational Lighthouse step.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Telemetry tests | `cd apps/telemetry && bun test src/ --isolate` | all pass |
| Landing tests | `cd apps/landing && bun test` | all pass |
| YAML parse | `bun -e "for (const f of ['.github/workflows/cloudflare.yml','.github/workflows/landing.yml']) Bun.YAML.parse(await Bun.file(f).text()); console.log('ok')"` | `ok` |

## Scope

**In scope**:
- `.github/workflows/cloudflare.yml` (telemetry job only)
- `.github/workflows/landing.yml` (one step)

**Out of scope**:
- The test files and app code (if a suite is red, STOP).
- Blog/docs workflows.

## Git workflow

- Branch: `test/ci-telemetry-landing`
- Conventional commit, e.g. `test(ci): run the telemetry and landing suites`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Prove both suites are green

**Verify**:
- `cd apps/telemetry && bun test src/ --isolate` → all pass.
- `cd apps/landing && bun test` → all pass.

If either is red, STOP and report (do not wire a red suite in).

### Step 2: Add the telemetry steps

In `.github/workflows/cloudflare.yml`, in the telemetry deploy steps (inside the dashboard job, after the telemetry filter), add an install step and a test step before the deploy:

```yaml
      - name: Install telemetry dependencies
        if: steps.filter.outputs.telemetry == 'true'
        working-directory: apps/telemetry
        run: pnpm install --frozen-lockfile

      - name: Test telemetry
        if: steps.filter.outputs.telemetry == 'true'
        working-directory: apps/telemetry
        run: bun test src/ --isolate
```

Match the surrounding step style and the actual filter-step id used in the file
(read the telemetry deploy step's own `if:` and copy it exactly). Without the
install step the suite fails with
`Cannot find module '@chm/types/telemetry'` on telemetry-only PRs.

**Verify**: `rg -n -B2 -A2 'bun test src/ --isolate' .github/workflows/cloudflare.yml` → the step is inside the telemetry section and gated like the deploy.

### Step 3: Add the landing step

In `.github/workflows/landing.yml`, after `Install dependencies` (`:55-56`) and before `Build`, add:

```yaml
      - name: Test
        run: pnpm test
```

**Verify**: `rg -n -A2 'name: Test' .github/workflows/landing.yml` → `pnpm test`; YAML parse command → `ok`.

## Test plan

CI-wiring change; the local suite runs in Step 1 and the YAML parse is the structural check.

## Done criteria

- [ ] Both suites pass locally
- [ ] Both workflows parse
- [ ] Each workflow contains exactly one new Test step in the right job
- [ ] `git status --short` lists only the two workflow files

## STOP conditions

- Either suite is red on `main` (report; do not gate on it).
- The telemetry job has no install step before where the test would go.

## Maintenance notes

- These are not required checks; a red run should still be treated as a real signal.
- Reviewer: confirm no deploy step was reordered.
