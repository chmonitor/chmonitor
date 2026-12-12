# Plan 193: Three hot-path wins (parallel mentions, hoisted formatters, memoized OpenAPI)

> **Executor instructions**: Follow this plan part by part. Run every
> verification command and confirm the expected result. If a "STOP conditions"
> item occurs in a part, stop that part and report; continue with the others.
> The reviewer maintains `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/components/agents/mentions/resolve-mentions.ts apps/dashboard/src/lib/format-readable.ts apps/dashboard/src/lib/api/openapi-spec.ts`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

Three independent, verified hot-path wastes: a prompt with N table mentions pays N serial HTTP round-trips, every rendered BackgroundBar cell allocates a new `Intl.NumberFormat`, and the static OpenAPI document is rebuilt and re-serialized on every request.

## Current state

- `apps/dashboard/src/components/agents/mentions/resolve-mentions.ts:61-78`:
  `for (const mention of mentions) { ... await fetchTableSchema(...) ... }`.
- `apps/dashboard/src/lib/format-readable.ts:56-74`:
  `formatReadableQuantity` builds `new Intl.NumberFormat('en-US', { style: 'decimal', ...options }).format(quantity)` on every call, with options derived only from the `short`/`long` preset.
- `apps/dashboard/src/lib/api/openapi-spec.ts:1105-1114`:
  ```ts
  export function openApiResponse(): Response {
    const body = JSON.stringify(buildOpenApiDocument())
    ...
  }
  ```
  The document is assembled from static registries and only changes per deploy.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Mentions tests | `cd apps/dashboard && bun test src/components/agents/mentions --isolate` | pass |
| Format tests | `cd apps/dashboard && bun test src/lib/format-readable.test.ts --isolate` | pass |
| OpenAPI tests | `cd apps/dashboard && bun test src/lib/api --isolate -t 'openapi'` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `apps/dashboard/src/components/agents/mentions/resolve-mentions.ts` + its test
- `apps/dashboard/src/lib/format-readable.ts` + its test
- `apps/dashboard/src/lib/api/openapi-spec.ts` + its test

**Out of scope**: the agent prompt builder, the OpenAPI registries, any other formatter.

## Git workflow

- Branch: `perf/hot-path-quick-wins`
- Conventional commit: `perf(dashboard): parallelize mentions and reuse hot-path allocations`
- No push, no PR.

## Steps

### Part A: Resolve table mentions in parallel

Collect the table mentions first, dedupe `(database, table)` pairs, `await Promise.all` over the unique pairs (each `fetchTableSchema`), then build `contextSections` in the original mention order from the resolved map. Resource/skill mentions keep their inline handling.

**Verify**: extend the mentions test with a fake `fetchTableSchema` that records concurrent calls: two distinct tables start together (max in-flight > 1) and the output order matches the mention order; a repeated table is fetched once. `bun test src/components/agents/mentions --isolate` → pass.

### Part B: Hoist the number formatters

In `format-readable.ts`, create two module-level formatters:

```ts
const NUMBER_FORMAT_SHORT = new Intl.NumberFormat('en-US', { style: 'decimal', notation: 'compact', compactDisplay: 'short' })
const NUMBER_FORMAT_LONG = new Intl.NumberFormat('en-US', { style: 'decimal', notation: 'standard' })
```

and return whichever matches `resolvedPreset`. Keep `getFormatSettings()` resolution exactly as is.

**Verify**: the existing format tests pass unchanged (same strings for both presets), and a new test asserts repeated calls return identical output for negative, zero, fractional and large values. `bun test src/lib/format-readable.test.ts --isolate` → pass.

### Part C: Memoize the OpenAPI body

In `openapi-spec.ts`, compute the serialized body lazily once:

```ts
let cachedBody: string | undefined
export function openApiResponse(): Response {
  cachedBody ??= JSON.stringify(buildOpenApiDocument())
  return new Response(cachedBody, { status: 200, headers: { 'Content-Type': OPENAPI_CONTENT_TYPE, 'Cache-Control': 'public, max-age=60' } })
}
```

Export a `resetOpenApiCacheForTests()` only if an existing test mutates the registries.

**Verify**: a test spies on `buildOpenApiDocument` (or calls `openApiResponse` twice and asserts identical bodies plus one build) → pass.

## Test plan

Per part: one new case proving the waste is gone (concurrency, allocation reuse, single build), plus the existing suites unchanged.

## Done criteria

- [ ] Mentions resolve in parallel, deduped, order preserved
- [ ] Formatters are module-level; outputs unchanged
- [ ] OpenAPI body is built once per process
- [ ] Targeted tests and build pass; Biome clean
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The mentions output order is semantically load-bearing in a way that a map cannot preserve (report the exact ordering rule).
- `formatReadableQuantity` is called with a preset outside `short`/`long` (report the call site).
- An existing test mutates the OpenAPI registries after first call (then the cache needs an invalidation hook; report it).

## Maintenance notes

- The formatters are immutable; do not add mutable options to them.
- If the OpenAPI document ever becomes dynamic, remove the memo in the same change.
