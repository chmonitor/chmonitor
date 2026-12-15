# Plan 192: Batch three serial round-trip loops

> **Executor instructions**: Follow this plan part by part. Run every
> verification command and confirm the expected result. If a part's "STOP
> conditions" item occurs, record it and continue with the other parts. The
> reviewer maintains `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/compare/merged-diff-hosts.ts apps/dashboard/src/lib/conversation-store/export.ts apps/dashboard/src/lib/conversation-store/agentstate-store.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW-MED (part C respects a remote API's rate limits)
- **Depends on**: none (part A is independent of plan 182's owner binding)
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Three loops await one network round-trip per item where a bounded-concurrency map would do: compare credentials per saved connection, conversation export per conversation (up to 1000), and AgentState delete-all per conversation. They make common actions minutes long and can time out mid-operation.

## Current state

- A: `apps/dashboard/src/lib/compare/merged-diff-hosts.ts:84-94` awaits
  `store.getCredentials` in a loop; `:105-117` awaits `resolveProxyCredentials`
  per browser session.
- B: `apps/dashboard/src/lib/conversation-store/export.ts:19-27` lists up to
  `EXPORT_MAX_CONVERSATIONS = 1000` metas and awaits `store.get` per meta in the
  streaming generator; route at `routes/api/v1/conversations/export.ts:66`.
- C: `apps/dashboard/src/lib/conversation-store/agentstate-store.ts:550-579`
  pages the list and awaits `deleteConversation` per conversation.
- The repo has a bounded-concurrency helper: `rg -n 'export .*mapWithPool' apps/dashboard/src packages` (use it; do not hand-roll).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Compare tests | `cd apps/dashboard && bun test src/lib/compare --isolate` | pass |
| Export tests | `cd apps/dashboard && bun test src/lib/conversation-store --isolate -t 'export'` | pass |
| Store tests | `cd apps/dashboard && bun test src/lib/conversation-store --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |

## Scope

**In scope**: the three files above and their tests.

**Out of scope**: the store interfaces (unless a `getMany` already exists), the routes, the streaming JSONL output.

## Git workflow

- Branch: `perf/batch-roundtrip-loops`
- Conventional commit: `perf(dashboard): batch three serial round-trip loops`
- No push, no PR.

## Steps

### Part A: Compare hosts

Replace both loops with `mapWithPool(items, 3, fn)` preserving order. Keep skipping postgres/engine-mismatched rows exactly as today.

**Verify**: a test with 10 connections counts `getCredentials` calls (still 10) but max in-flight > 1; order preserved.

### Part B: Conversation export

Prefetch ahead of the consumer: resolve metas in pages (e.g. 5–10) with `mapWithPool`, yield them in order. Keep the JSONL output byte-identical.

**Verify**: existing export golden/format test passes unchanged; a call-count test shows max in-flight > 1.

### Part C: AgentState delete-all

Delete with bounded concurrency (5) while paging; stop paging when a page is exhausted. Handle a failed delete without aborting the rest (collect failures and report at the end, as today).

**Verify**: a fake backend records concurrency: max in-flight ≤ 5 and > 1; a failing delete does not prevent the others.

## Test plan

One concurrency/order test per part plus every existing test unchanged.

## Done criteria

- [ ] All three loops bounded-concurrent, order/behavior preserved
- [ ] Targeted suites and build pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- No reusable bounded helper exists (report; a 10-line local helper then needs its own review).
- The export consumer depends on lazy fetching to keep memory low (report the reason; paging already bounds it).

## Maintenance notes

- Concurrency stays small (3–5): the targets are D1, a remote AgentState API, and ClickHouse.
