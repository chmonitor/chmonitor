# Plan 145: Correct the Worker bundle-size budget in the contributor docs

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- CONTRIBUTING.md apps/dashboard/README.md`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: docs
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Contributors are told to optimize against a Cloudflare gzip limit that no longer
exists. The real gate is uncompressed: a 16 MiB growth warning and Cloudflare's
64 MiB hard limit. The current gzip measurement (~3.20 MiB) already exceeds the
documented 3 MiB "cap" while production deploys are green, which makes the docs
look broken and a red bundle-size run impossible to interpret.

## Current state

- `CONTRIBUTING.md:124-130`:
  > The dashboard deploys to Cloudflare Workers. The free-plan gzip limit is 3 MiB.
  > Baseline is ~1.82 MiB. CI measures the bundle on every push/PR via
  > `wrangler deploy --minify --dry-run` and warns above 2.5 MiB.
- `apps/dashboard/README.md:37`:
  `| Worker bundle (gzip) | 2,708 KiB | **1,793 KiB** (−34%, 42% headroom under CF's 3 MiB cap) |`
- `apps/dashboard/README.md:50-53`: "Client-only heavy libs ... never count against the 3 MiB Worker limit."
- The truth, `docs/knowledge/worker-bundle-size.md:31-40` and
  `.github/workflows/bundle-size.yml:18-29`:
  - Cloudflare removed compressed limits on 2026-09-04; only the uncompressed
    bundle is limited, at **64 MiB on all plans**.
  - Latest measurement (2026-12-03): `Total Upload: 14258.95 KiB / gzip: 3281.55 KiB`.
  - Budgets in CI: `BUNDLE_UPLOAD_WARN_KIB: '16384'` (16 MiB growth budget),
    `BUNDLE_UPLOAD_ERROR_KIB: '65536'` (64 MiB hard limit).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Stale-figure check | `rg -n '3 MiB\|3MB\|2\.5 MiB\|free-plan gzip' CONTRIBUTING.md apps/dashboard/README.md` | no cap claims remain |
| Lint | `pnpm exec biome check CONTRIBUTING.md apps/dashboard/README.md` | exit 0 |

## Scope

**In scope**:
- `CONTRIBUTING.md` (the "Bundle size budget" section only)
- `apps/dashboard/README.md` (the bundle rows/sentences at `:37` and `:50-53`)

**Out of scope**:
- `docs/knowledge/worker-bundle-size.md` and `bundle-size.yml` (already correct)
- Other 3 MiB mentions in historical release notes or blog posts

## Git workflow

- Branch: `docs/bundle-size-budget`
- Conventional commit, e.g. `docs: replace the retired 3 MiB gzip budget with the real one`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Fix CONTRIBUTING

Replace the paragraph at `CONTRIBUTING.md:124-130` with prose stating:

- Cloudflare now checks only the **uncompressed** Worker bundle, 64 MiB on all
  plans (compressed limits were removed 2026-09-04).
- CI's budgets live in `.github/workflows/bundle-size.yml`:
  `BUNDLE_UPLOAD_WARN_KIB = 16384` (16 MiB growth warning) and
  `BUNDLE_UPLOAD_ERROR_KIB = 65536` (Cloudflare's hard limit).
- The gzip figure is informational only; cite `docs/knowledge/worker-bundle-size.md`.
- Keep the existing note that CI measures via
  `wrangler deploy --minify --dry-run` on push/PR.

**Verify**: `rg -n '3 MiB|2\.5 MiB|free-plan gzip' CONTRIBUTING.md` → no match.

### Step 2: Fix the dashboard README

1. `:37` table row: keep the measured gzip numbers as historical comparison but
   replace the cap clause, e.g.
   `(−34%; the old 3 MiB gzip cap is retired)`.
2. `:53`: replace "never count against the 3 MiB Worker limit" with
   "never count against the uncompressed Worker size budget
   (`.github/workflows/bundle-size.yml`)".
3. If a sentence nearby still asserts the gzip cap, update it the same way.

**Verify**: `rg -n '3 MiB' apps/dashboard/README.md` → no match (or only an
explicit "(retired)" historical mention; list any kept mention in your report).

### Step 3: Lint

**Verify**: `pnpm exec biome check CONTRIBUTING.md apps/dashboard/README.md` → exit 0.

## Test plan

Docs-only. The `rg` assertions above are the regression guard; no test files.

## Done criteria

- [ ] No live claim of a 3 MiB / 2.5 MiB gzip cap remains in the two files
- [ ] Both files name the real budgets (16 MiB warn / 64 MiB limit) or link the workflow
- [ ] `pnpm exec biome check CONTRIBUTING.md apps/dashboard/README.md` exits 0
- [ ] `git status --short` lists only the two in-scope files

## STOP conditions

- The budget constants in `bundle-size.yml` differ from `16384`/`65536` (then
  the plan's numbers are stale; report the new values instead of editing docs).
- A 3 MiB mention is in a historical release note section that must not change.

## Maintenance notes

- When the Worker budget changes, update `bundle-size.yml`, then
  `docs/knowledge/worker-bundle-size.md`, then these two files. Never restate a
  limit without the workflow as the source.
