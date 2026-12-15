# Plan 168: Make query packs authorable and version-enforced

> **Executor instructions**: Follow this plan step by step. This is a SPIKE
> with one small shipped slice. Run every verification command and confirm the
> expected result. If a "STOP conditions" item occurs, stop and report. The
> reviewer maintains `plans/README.md`; do not edit it.
>
> **Drift check (run first)**:
> `git diff --stat 3e7e48dda..HEAD -- apps/dashboard/src/lib/query-config/declarative`
> A mismatch against the excerpts below is a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M (spike + export function; the full ecosystem is L)
- **Risk**: LOW
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `3e7e48dda`, 2026-12-09

## Why this matters

"Ship new queries without a rebuild" is the OSS-extensibility promise, and the loader half ships: `CHM_PACK_REGISTRY_URL` fetches packs. But authors must hand-write YAML with no export/validate loop, operators cannot see which pack supplied a query, and `minChmVersion` is accepted yet not enforced, so a pack can target a version the server does not have. The 92-entry built-in catalog is a ready-made first pack. This spike defines the authoring loop and ships the smallest useful slice: export + version enforcement.

## Current state

- `apps/dashboard/src/lib/query-config/declarative/pack-registry.ts:4-35` documents the env loader; `:64` reads `CHM_PACK_REGISTRY_URL`; `:10` and `:78` note `minChmVersion` is "accepted, not yet enforced (v1)".
- `docs/content/reference/catalog-contributing.mdx:11`: "A drop-in community catalog directory ... is planned but not yet built."
- `docs/knowledge/declarative-config-catalog.md:209` records the unenforced `minChmVersion` and deferred pack signing.
- `plans/54-query-config-pack-registry.md:41` left signature/verification open.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Declarative tests | `cd apps/dashboard && bun test src/lib/query-config/declarative --isolate` | pass |
| Build | `cd apps/dashboard && pnpm run build` | exit 0 |
| Lint | `pnpm exec biome check <changed files>` | exit 0 |

## Scope

**In scope**:
- `docs/knowledge/query-pack-authoring.md` (create: design note)
- `apps/dashboard/src/lib/query-config/declarative/pack-export.ts` (create)
- `apps/dashboard/src/lib/query-config/declarative/pack-export.test.ts` (create)
- `apps/dashboard/src/lib/query-config/declarative/pack-registry.ts` (enforce `minChmVersion` with a skip + warning)
- `docs/content/reference/catalog-contributing.mdx` (one paragraph on the export loop)

**Out of scope**:
- Pack signing/verification (open question; note it).
- A hosted community catalog.
- Provenance UI.

## Git workflow

- Branch: `feat/pack-authoring`
- Conventional commit, e.g. `feat(query-config): export packs and enforce minChmVersion`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Design note

Answer: how an author exports the built-in catalog as a starting pack; how `minChmVersion` compares to the running ClickHouse version (which helper provides it: `rg -n 'clickhouseVersion|version' apps/dashboard/src/lib/clickhouse-version*`); what a skipped query should surface (warning log + UI?); whether pack provenance belongs in the table's SQL panel; what signing would require.

### Step 2: Enforce `minChmVersion`

In `pack-registry.ts`, when a pack's `minChmVersion` is newer than the running server version, skip its queries with a single clear warning (pack name, required version, actual). Missing version → load as today. Add a test with a fake version.

**Verify**: `cd apps/dashboard && bun test src/lib/query-config/declarative --isolate` → pass, including the new skip test.

### Step 3: Export the built-in catalog

`pack-export.ts`:

```ts
/** Serialize the built-in declarative catalog into a pack manifest. */
export function exportBuiltInPack(meta: { name: string; version: string; minChmVersion?: string }): QueryPackManifest
```

It must produce an object that the loader's own zod schema accepts (import the schema; do not duplicate it). Round-trip test: export → parse with the loader schema → same query count as the catalog.

**Verify**: `bun test src/lib/query-config/declarative/pack-export.test.ts --isolate` → pass.

### Step 4: Docs

Add one paragraph to `catalog-contributing.mdx`: export the built-in pack, edit, validate by loading it via `CHM_PACK_REGISTRY_URL`, then PR. Keep the existing "planned but not yet built" statement for the hosted directory.

**Verify**: `cd apps/docs && pnpm run types:check` if cheap, or `pnpm exec biome check docs/content/reference/catalog-contributing.mdx`.

## Test plan

- New: `minChmVersion` skip/enforce cases; export round-trip through the loader schema.
- Existing declarative tests must pass unchanged.

## Done criteria

- [ ] A pack requiring a newer ClickHouse is skipped with a clear warning
- [ ] `exportBuiltInPack()` round-trips through the loader schema
- [ ] Design note lists the open questions (signing, provenance, index)
- [ ] Build and targeted tests pass
- [ ] `git status --short` lists only in-scope files

## STOP conditions

- The loader schema is not exported (report; do not duplicate it).
- No running ClickHouse version is available at pack-load time (report where it would need plumbing).
- Exporting the catalog produces a manifest the loader rejects (report the mismatch).

## Maintenance notes

- Signing remains the gate for a public catalog; do not accept remote packs from untrusted URLs without it in a future plan.
- Keep the built-in catalog as the fail-closed default.
