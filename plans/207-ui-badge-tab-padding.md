# Plan 207: Fix the sidebar badge collision and the cramped tab / segmented-control padding

> **Executor instructions**: Follow this plan part by part. Run every verification command and confirm the expected result. If a part's "STOP conditions" item occurs, record it and continue with the other parts. The reviewer maintains `plans/README.md`; do not edit it.
>
> **Before any UI edit**: read `/home/duyet/project/chmonitor/.claude/skills/product-design/SKILL.md` (design tokens, spacing, and the rule that `components/ui/` is never edited directly). Match its conventions.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/components/navigation/nav-main/menu-item.tsx apps/dashboard/src/components/date-range`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW-MED (visual; no browser in the executor environment)
- **Depends on**: none
- **Category**: dx (UI polish)
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Three reported visual defects: the sidebar count badge overlaps the expand chevron (screenshot: "Data & Storage" row, badge "4" on top of ">"), the page tab bar has uneven/cramped padding, and the date-range segmented control overflows its card (screenshot: "FAILED QUERIES", the 24h/7d/30d/12M control spilling past the card edge).

## Current state

- `apps/dashboard/src/components/navigation/nav-main/menu-item.tsx`: the right edge stacks absolutely-positioned `HideButton`, `AddButton`, `PinButton`, `RowActionsMenu` and up to two `SidebarMenuBadge`s (`:180-205`), with offsets keyed on `hasBadge`/`hasAdd`. A collapsible group also renders a chevron there, which those offsets do not account for.
- Tab labels come from `apps/dashboard/src/routes/(dashboard)/-charts-config/index.ts` (Overview / Cluster Topology / Queries / Memory & CPU); find the tab list with `rg -n 'TabsList|TabsTrigger' apps/dashboard/src --glob '!*.test.*' | head`.
- Date-range presets: `apps/dashboard/src/components/date-range/date-range-presets.ts` (`24h` … `12M`); its renderer lives under `components/date-range/`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Navigation tests | `cd apps/dashboard && bun test src/components/navigation --isolate` | pass |
| Date-range tests | `cd apps/dashboard && bun test src/components/date-range --isolate` | pass |
| Menu invariants | `cd apps/dashboard && bun test src/lib/menu --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**: the nav-main row components, the date-range component, the tab bar's usage site, and their tests. **Never** `components/ui/**`.

**Out of scope**: the menu data model, the page-sweep guard's logic.

## Git workflow

- Branch: `fix/ui-badge-tab-padding`
- Conventional commit: `fix(ui): separate the sidebar badge from the chevron and tighten tab padding`
- No push, no PR.

## Steps

### Part A: Sidebar badge vs chevron

1. Find where the collapsible chevron renders (`rg -n 'ChevronRight|ChevronDown|CollapsibleTrigger' apps/dashboard/src/components/navigation/nav-main`).
2. Treat the chevron as another right-edge slot: add a `hasChevron` input to the row and shift the badge/action offsets left of it (coordinate with `HideButton`/`AddButton`/`PinButton`/`RowActionsMenu`'s documented `hasBadge` shift). Prefer one shared offset helper over ad-hoc `pr-*`/`right-*` classes.
3. The badge must never overlap the chevron in either expanded state; the title truncation (`pr-*`) must still leave room for all slots.

**Verify**: navigation + menu tests pass; add/extend a class-level test if one exists for these offsets. `pnpm run build` → exit 0. Because there is no browser here, note in the report that pixel verification is the user's.

### Part B: Tab padding

1. Locate the tab list (command above) and read the wrapper's classes.
2. Make the horizontal rhythm consistent: one source of padding (the trigger), equal gaps, no double padding from the wrapper; keep the active underline aligned with the label. Follow the product-design spacing scale.
3. If the tab primitive is `components/ui/tabs.tsx`, style only at the usage site.

**Verify**: any tab test passes; build exits 0.

### Part C: Segmented control overflow

1. Locate the control rendered in the Failed Queries card (`rg -n 'DateRange' apps/dashboard/src/components --glob '!*.test.*' | head`).
2. Make it fit: reduce horizontal padding of the segments, allow the control to wrap or shrink inside the card header, and never overflow the card's right edge at md widths. Keep every preset reachable.
3. Do not remove presets.

**Verify**: date-range tests pass; build exits 0.

## Test plan

Existing suites for navigation, menu, and date-range must stay green; extend a test only where a class-level contract already exists. Visual confirmation is handed to the user (no browser in the executor environment).

## Done criteria

- [ ] Badge no longer overlaps the chevron in the row markup
- [ ] Tab triggers have consistent single-source padding
- [ ] The date-range control stays inside its card
- [ ] No file under `components/ui/` changed
- [ ] Targeted tests and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- A fix requires editing `components/ui/**` (report and style at the usage site instead).
- The overlap comes from a third-party primitive's absolute positioning that cannot be offset without touching ui (report the element and the available wrapper classes).
- The tab/segment components have no tests and adding one needs a new harness (report).

## Maintenance notes

- The right-edge slot offsets are a small layout contract; keep them in one helper with a comment per slot so the next badge does not collide again.
