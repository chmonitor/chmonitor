---
id: dashboard-sharing
title: Dashboard sharing round-trip
type: spec
status: active
updated: 2026-12-10
tags:
  - dashboard
  - sharing
  - persistence
  - import-export
related:
  - cloud-saas-mode
  - product-design
---

# Dashboard sharing round-trip

Dashboard persistence and sharing already existed server-side; the UI never
minted a share and the share URL returned raw JSON instead of a dashboard.
This note records the design decisions for finishing the round-trip
(share → view → import), the slice implemented in plan 166, and what is left.

Code: `apps/dashboard/src/lib/dashboard-storage/` (storage),
`apps/dashboard/src/components/dashboard/saved-dashboards-toolbar.tsx`
(share/unshare/export/import), `apps/dashboard/src/routes/share.$slug.tsx`
(public viewer), `apps/dashboard/src/lib/dashboard-storage/validate-layout.ts`
(strict import validation).

## Existing pieces (before plan 166)

- `remote-store.ts`: `shareDashboardRemote(name)` → slug,
  `unshareDashboardRemote(name)`; re-exported by `dashboard-storage/index.ts`
  as `shareDashboard` / `unshareDashboard` (they throw on the localStorage
  backend, since a single browser has no server to serve a link).
- `routes/api/dashboards/share.ts`: authenticated POST (mint, idempotent) and
  DELETE (revoke, clears `share_slug` + `is_shared` in one write).
- `routes/api/dashboards/share.$slug.ts`: public, unauthenticated GET,
  rate-limited by IP, `Cache-Control: none`, projecting only
  `{ name, layout }`; unknown and revoked slugs both return the same 404.
- `d1-store.ts` persists `layout_json`; `setSharing` mints
  `crypto.randomUUID()` slugs; `D1_GET_DASHBOARD_BY_SLUG_SQL` filters
  `share_slug = ? AND is_shared = 1`.

## Decisions

### 1. Viewer route

`/share/$slug` lives at `apps/dashboard/src/routes/share.$slug.tsx` as a
**top-level public page**, outside the `(dashboard)` pathless route group. It
therefore renders without `DashboardShell`, the sidebar, the host switcher or
`FirstRunGate` — a visitor following a link has no workspace and must not be
asked to create one. The page fetches the share endpoint client-side and
renders the existing `Grid` in `view` mode (`WidgetFrame mode="view"`, no drag,
resize or remove affordances) inside `DashboardTimeRangeProvider`, which
`widget-chart` requires. Widgets keep their own data fetching; with no `?host`
in the URL `useHostId()` falls back to host `0`, the same fallback any page
gets when opened without a host param. Whether those queries succeed is the
deployment's read posture, not something the viewer fakes or bypasses.

An unknown slug renders an `EmptyState` error state, not a router 404 page:
the app has no global 404 route, the page is a prerendered shell whose data
arrives client-side (a build-time 404 is impossible without hitting storage),
and the API deliberately does not distinguish "never existed" from "revoked".

### 2. Validation

`normalizeLayout` / `isValidWidget` (`@/types/dashboard-layout`) already
validate geometry and widget type, but `normalizeLayout` is deliberately
lenient: it **drops** invalid widgets so a corrupt saved row still loads. That
is wrong for untrusted input (an import or a shared payload), where silent
loss hides a bad file.

No zod schema exists for `DashboardLayout` (zod is a dependency, but layouts
are hand-validated). The spike adds a strict helper instead:
`validateImportedLayout` in `dashboard-storage/validate-layout.ts`.

- Accepts raw text (checked for size **before** parsing) or an already-parsed
  value.
- Accepts the versioned export envelope **or** the bare persisted
  `{ widgets: [...] }` shape (treated as version 1).
- Rejects an unknown `version`.
- Bounds the payload (`MAX_IMPORTED_LAYOUT_BYTES` = 256 KiB) and widget count
  (`MAX_IMPORTED_WIDGETS` = 64).
- Every widget must pass `isValidWidget` (type, geometry, grid bounds);
  widget ids must be unique.
- Never throws: every failure is `{ ok: false, error }` with a message fit
  for a toast.

Both the import action and the viewer run it before anything is stored or
rendered; a bad layout shows an error state, never a crash.

### 3. Is sharing a paid feature?

**No.** `lib/billing/plan-enforcement.ts` has no sharing capability at all;
`custom_dashboards` is `{ status: 'deferred', reason: 'Free during early
access; gate when paid GA launches.' }` (advertised, not gated) and
`alerting_*` are `inherent`. Dashboard persistence is gated only by the
`conversationDb` feature flag, which is an infrastructure availability check
(server-side storage present), not billing. No paywall was added.

### 4. Export/import format

Export writes a versioned envelope:

```json
{ "version": 1, "name": "My dashboard", "layout": { "widgets": [] } }
```

`layout` is exactly the persisted `layout_json`, so the file is the natural
interchange format and imports through the existing save path with no new D1
schema. Import accepts the envelope (version must be 1) or a bare
`{ widgets: [...] }` file. A future shape change bumps
`DASHBOARD_EXPORT_VERSION`; old files are then rejected with a clear message
rather than mis-parsed.

### 5. Unshare UX

Share / Unshare live in `SavedDashboardsToolbar`, enabled when a saved
dashboard is selected. Share is idempotent server-side (an already-shared
dashboard keeps its slug) and copies `${origin}/share/${slug}` (falls back to
a prompt when the clipboard is unavailable outside a secure context).
Unshare asks for confirmation and immediately revokes: `share_slug` is
cleared and `is_shared` set to 0 in the same write, the API 404s, and
`Cache-Control: none` means no cached copy keeps the old link alive.

The toolbar cannot *display* current share state: the authenticated list API
projects only `{ name, layout }`. The spike shows both actions and remembers
the slug minted in this session. A follow-up can add `isShared` to the list
projection and turn this into a real toggle.

## STOP-condition check

- Widgets render without an authenticated/host context: **partly**.
  `useHostId()` falls back to host 0 and `widget-chart` needs
  `DashboardTimeRangeProvider` (the viewer wraps it), so the viewer renders;
  widgets whose backing host is not publicly readable show their own error
  states. That is the existing widget behaviour, not faked data.
- Sharing plan-gated: **no** (see above).
- Share endpoint auth posture had to change: **no**; the public GET already
  exists and was reused unchanged.

## Follow-ups

- Add `isShared`/`shareSlug` to `/api/dashboards/list` so Unshare can be a
  real toggle.
- "Duplicate shared dashboard to mine" action on the viewer.
- Versioned export files across releases (the envelope makes this safe).
- Billing gating of sharing, if the product ever decides to charge for it.
