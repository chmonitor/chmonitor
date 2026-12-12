# Plan 166: Finish dashboard sharing as a round-trip (spike + smallest slice)

> **Executor instructions**: Follow this plan step by step. This is a SPIKE
> with a small prototype: the main deliverable is a design note plus one
> end-to-end slice. Run every verification command and confirm the expected
> result. If a "STOP conditions" item occurs, stop and report. The reviewer
> maintains `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/dashboard-storage apps/dashboard/src/routes/api/dashboards apps/dashboard/src/components/dashboard/saved-dashboards-toolbar.tsx`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M (spike + slice; full feature is L)
- **Risk**: LOW-MED
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Dashboard persistence and sharing already exist server-side (`shareDashboardRemote`/`unshareDashboardRemote`, a public share endpoint returning `{name, layout}`), but the UI never mints a share and the share URL returns raw JSON instead of a dashboard. Users also cannot move a saved dashboard between installs. The data model already supports all of it; only the round-trip is missing.

## Current state

- `apps/dashboard/src/lib/dashboard-storage/remote-store.ts:97` `shareDashboardRemote(name)`, `:115` `unshareDashboardRemote(name)`; re-exported at `dashboard-storage/index.ts:116,128`.
- `apps/dashboard/src/routes/api/dashboards/share.$slug.ts` — public unauthenticated GET returning `{ dashboard: { name, layout } }`.
- `apps/dashboard/src/components/dashboard/saved-dashboards-toolbar.tsx:24-27` imports only `deleteDashboard, listDashboards, loadDashboard, saveDashboard`; no share/export/import action.
- `apps/dashboard/src/lib/dashboard-storage/d1-store.ts:49` persists `layout_json`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Storage tests | `cd apps/dashboard && bun test src/lib/dashboard-storage --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `docs/knowledge/dashboard-sharing.md` (create: design note, follow the frontmatter of a sibling note)
- `apps/dashboard/src/components/dashboard/saved-dashboards-toolbar.tsx` (share/unshare + export/import actions)
- `apps/dashboard/src/routes/share.$slug.tsx` or the app's public-route equivalent (create: read-only viewer)
- A validation helper for imported layouts + its test

**Out of scope**:
- Billing gating of sharing (investigate and report; do not add a gate).
- New D1 schema.
- Changing the public share API's projection (`{name, layout}` only).

## Git workflow

- Branch: `feat/dashboard-sharing-roundtrip`
- Conventional commit, e.g. `feat(dashboard): share, view and import saved dashboards`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Write the design note

Answer with recommendations:
1. **Viewer route**: where `/share/$slug` lives (public page vs dashboard route), how it renders the layout read-only with the existing widget components (find them: `rg -n 'layout_json|DashboardLayout' apps/dashboard/src/lib/dashboard-storage apps/dashboard/src/components/dashboard`), and how it handles an unknown slug (404 page).
2. **Validation**: imported/shared layouts must be validated against the `DashboardLayout` type before rendering/storage. What validator exists (`zod`?) or must one be added?
3. **Paid feature?** Is sharing plan-gated? Check `lib/billing/plan-enforcement.ts` for a dashboards/sharing capability and report the truth; do not add a gate.
4. **Export/import format**: the persisted `layout_json` is the natural interchange format; state versioning.
5. **Unshare UX**: where the toggle lives and what it does to existing links.

### Step 2: Prototype the smallest slice

- Toolbar: add Share (calls `shareDashboard(name)`, copies the URL), Unshare, Export (downloads `layout_json`), Import (file input → validate → `saveDashboard`).
- Viewer: a public page that fetches the share endpoint and renders the layout read-only (no edit controls, no host queries beyond what widgets already do).
- Validate before render/store; a bad layout shows an error state, never a crash.

**Verify**: `cd apps/dashboard && pnpm run build` → exit 0; `bun test src/lib/dashboard-storage --isolate` → pass.

### Step 3: Test

- Validation helper: valid layout round-trips; invalid shapes rejected (missing widget type, wrong version, oversized payload).
- Storage tests unchanged.

**Verify**: `cd apps/dashboard && bun test src/lib/dashboard-storage src/lib/dashboard-* --isolate` → pass.

## Test plan

New validation tests plus the existing `dashboard-storage/index.test.ts` (it already covers share/unshare wiring at `:86-87`).

## Done criteria

- [ ] A shared link renders a read-only dashboard (or the report explains what blocked it)
- [ ] Toolbar can share/unshare/export/import
- [ ] Imported layouts are validated before storage/render
- [ ] Build and targeted tests pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The widget components cannot render without an authenticated/host context (report the dependency instead of faking data).
- Sharing turns out to be plan-gated and the gate cannot be satisfied in OSS (report; do not add a paywall).
- The share endpoint's auth posture would need to change to render the viewer.

## Maintenance notes

- The public projection must stay `{name, layout}`; do not leak owner fields.
- A follow-up can add versioned export files and a "duplicate shared dashboard to mine" action.
