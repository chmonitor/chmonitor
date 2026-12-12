# Plan 164: Browse stored weekly reports in the app

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving on. If a
> "STOP conditions" item occurs, stop and report. The reviewer maintains
> `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/insights/weekly-report-store.ts apps/dashboard/src/routes/api/v1/insights/weekly-report.ts apps/dashboard/src/components/reports`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S-M
- **Risk**: LOW
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Weekly reports are generated, stored (`summary_json`, `html`, `delivered`, `generated_at`) and delivered, but from the user's perspective they are write-only: once the email or Slack message scrolls away, the stored report cannot be reopened, re-read or downloaded. The view endpoint already exists; only a client is missing. This is a cheap retention surface for an existing feature.

## Current state

- `apps/dashboard/src/lib/insights/weekly-report-store.ts` — D1-backed store (fail-open: no D1 → no reports, never crashes).
- `apps/dashboard/src/routes/api/v1/insights/weekly-report.ts` — `GET /api/v1/insights/weekly-report` with optional `week` (`YYYY-MM-DD`) and `format` (`html` default, or JSON); inherits the deployment's auth posture.
- `apps/dashboard/src/db/conversations-migrations/0014_weekly_reports.sql` persists rows keyed by host + week.
- `apps/dashboard/src/components/reports/report-settings-panel.tsx:134,160` only generates or test-sends; `apps/dashboard/src/menu/settings.ts:43` is the only menu entry.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Store/route tests | `cd apps/dashboard && bun test src/lib/insights src/routes/api/v1/insights --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/routes/api/v1/insights/weekly-reports.ts` (create: list endpoint) OR extending the existing route with a list mode — choose the list endpoint.
- `apps/dashboard/src/lib/insights/weekly-report-store.ts` (add a `list` function if absent)
- `apps/dashboard/src/components/reports/past-reports.tsx` (create)
- The settings/report page that hosts the panel (`report-settings-panel.tsx` or its route)
- Tests for the new endpoint and store function

**Out of scope**:
- Re-sending a stored report (needs a POST with delivery side effects).
- Changing the HTML renderer.
- Cron generation.

## Git workflow

- Branch: `feat/past-reports-browser`
- Conventional commit, e.g. `feat(insights): browse stored weekly reports`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Discover the store's surface

Run `rg -n 'export (async )?function|export const' apps/dashboard/src/lib/insights/weekly-report-store.ts`.
If a list function exists, reuse it; otherwise add
`listWeeklyReports(hostId, limit = 20)` returning `{ weekStart, generatedAt, delivered }[]`
(no HTML/summary payload) ordered newest first, scoped exactly like the existing
`get` function.

**Verify**: the function is exported and its SQL filters by the same host/owner scope as the existing read.

### Step 2: Add the list endpoint

Create `GET /api/v1/insights/weekly-reports` mirroring the auth posture and
error style of the existing weekly-report route (`createFileRoute` +
`server.handlers`, the same guard/allowlist treatment, 404/empty array when D1 is
unavailable). It returns JSON metadata only, no HTML.

**Verify**: add a route test next to the existing one covering: rows returned for a seeded store, empty when D1 is unavailable, and auth posture unchanged (`rg` the guard).

### Step 3: Add the UI

Create `past-reports.tsx`: a list of weeks with `generated_at` and a delivered
badge; each row has "View" (opens `/api/v1/insights/weekly-report?week=...`) and
"Download HTML" links. Wire it into the reports settings page below the existing
panel. Use the existing card/table/badge primitives (see
`.claude/skills/product-design` conventions in the repo).

**Verify**: `cd apps/dashboard && pnpm run build` → exit 0.

### Step 4: Regression

**Verify**: `cd apps/dashboard && bun test src/lib/insights src/routes/api/v1/insights --isolate` → pass.

## Test plan

- Store: list scoping and ordering.
- Route: seeded list, empty/unavailable D1, auth posture.
- Pattern: the existing weekly-report route test.

## Done criteria

- [ ] A signed-in user sees past weeks and can open/download each report
- [ ] List endpoint returns metadata only, same auth as the view endpoint
- [ ] Targeted tests and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The store has no owner/host scoping to mirror (report before inventing one).
- The view endpoint's auth posture differs from what the list would inherit.
- The settings page has no room to host the list without a design change (propose one in the report).

## Maintenance notes

- A later plan can add re-send and retention settings.
- Keep the list payload small; the HTML stays behind the existing endpoint.
