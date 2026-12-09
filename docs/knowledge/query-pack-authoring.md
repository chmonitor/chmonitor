---
id: query-pack-authoring
title: Query pack authoring
type: decision
status: active
updated: 2026-12-10
tags:
  - query-config
  - declarative
  - packs
  - authoring
related:
  - declarative-config-catalog
  - query-config-format
---

# Query pack authoring

Design note from the plan-168 spike. The loader half of query packs already
shipped (`CHM_PACK_REGISTRY_URL`, plan 54); this note defines the authoring
loop and records the slice that shipped with it: **export the built-in catalog**
and **enforce `minChmVersion`**.

## What shipped

- `declarative/pack-export.ts` — `exportBuiltInPack(meta)` turns
  `DECLARATIVE_CATALOG` into a manifest, validated by the loader's own
  `packManifestSchema` (exported from `pack-registry.ts`; not duplicated).
- `declarative/pack-registry.ts` — `minChmVersion` is now enforced:
  `isPackCompatible()` gates each pack right after manifest validation.

## The authoring loop

1. **Export** the built-in catalog as a starting pack:

   ```ts
   import { writeFileSync } from 'node:fs'
   import { stringify } from 'yaml'
   import { exportBuiltInPack } from './pack-export'

   const manifest = exportBuiltInPack({
     name: 'my-pack',
     version: '0.1.0',
     minChmVersion: '0.3.12', // optional
   })
   writeFileSync('pack.yaml', stringify(manifest))
   ```

2. **Edit** `pack.yaml`: keep the checks you want, rename the pack, drop the
   rest. Each entry is a normal `DeclarativeQueryConfig` (same contract as
   `docs/knowledge/declarative-config-catalog.md`).
3. **Validate by loading it for real**:

   ```sh
   CHM_CONFIG_SOURCE=declarative \
   CHM_PACK_REGISTRY_URL=file:///absolute/path/pack.yaml \
   pnpm run dev
   ```

   `ensurePacksLoaded` fetches once at startup; a bad manifest or query is
   `warn`-logged and skipped, never fatal. A pack URL can also be an HTTP(S)
   URL served by any static host.
4. **Contribute back** the useful entries as a PR to the catalog (or keep the
   pack private for your own deployment).

Precedence is unchanged: local `queries.d` > packs > built-in
`DECLARATIVE_CATALOG` > TS `queries`. A later URL wins on a name collision.

## How `minChmVersion` is checked

`minChmVersion` is a **chmonitor (dashboard) version**, not a ClickHouse
server version:

- The running value is `APP_VERSION` from `lib/whats-new/app-version.ts`
  (reads `apps/dashboard/src/package.json`).
- Comparison uses the shared semver helpers in `lib/whats-new/version.ts`
  (`parseSemver` + `compareVersions`), the same ones the What's new flow uses.
- The gate is per pack, not per query: a pack that requires a newer app is
  skipped as a whole with one warning naming the pack, the required version
  and the actual one. It never partially loads.
- No `minChmVersion` → load as today. An unparseable version on either side →
  also load: the gate is advisory, and a typo must not silently drop a pack.

**Why not a ClickHouse version gate?** The ClickHouse version is not available
at pack-load time. `ensurePacksLoaded(runtimeEnv)` receives only env, has no
`hostId`, and its result is memoized for the process lifetime while hosts can
run different ClickHouse versions. A `minClickhouseVersion` field would need
plumbing at a per-host call site: `getQueryConfigByName(name, runtimeEnv)` (still
no `hostId`) or the `tables/$name` route handlers, which know `hostId` and
already `await ensurePacksLoaded` before the lookup. Out of scope here.

## What a skipped pack surfaces

Today: the `warn` log line plus an entry in `LoadPacksResult.skipped`.
`ensurePacksLoaded` returns only the catalog, so `skipped` never reaches the UI.
That is acceptable for a startup-only, operator-configured feature (the
operator reads the logs), but see the provenance item below: the same channel
could feed a badge later.

## Does provenance belong in the SQL panel?

Recommendation: **yes, a small badge, not a new panel.** The SQL/request-info
dialog (`components/dialogs/dialog-sql.tsx`, `RequestInfoContent`) is already
fed by `CardToolbar` from `table-client.tsx` and the chart cards, and is where
an operator asks "where did this query come from?".

`QueryConfig` carries no source field today, so showing it means:

1. Attach provenance when `getQueryConfigByName` resolves a pack query (e.g. an
   optional `source?: { kind: 'pack'; name: string; version: string }` field on
   the returned config; leave it undefined for built-in configs to avoid
   noise).
2. Thread it to `CardToolbar` → `RequestInfoContent` and render a badge next to
   the SQL.

Keep it out of table columns and URLs; it is metadata about the query, not
data.

## What signing would require

A public catalog should not be trusted from an arbitrary URL without it:

- **Sign the exact bytes**, not the parsed object: a detached signature over
  the raw manifest text, verified *before* YAML parsing. YAML re-serialization
  is not canonical, so verifying after parse lets a different document produce
  the same object.
- **Key distribution**: an operator-configured public key
  (e.g. `CHM_PACK_PUBLIC_KEY`), not trust-on-first-use from the same URL that
  served the pack.
- **Fail closed**: when a key is configured, reject unsigned packs and bad
  signatures (unlike today's advisory version gate). `file://` packs are
  operator-local and can stay exempt, like `CHM_CONFIG_DIRECTORY`.
- **Algorithm**: Ed25519 (minisign/libsodium style) is a good fit; no crypto
  dependency exists in the dashboard today.
- **Lifecycle**: key rotation, multiple trusted keys, and a replay policy
  (a valid old pack re-served under the same name).
- HTTPS alone is not enough: the URL list is operator-set but the remote host
  is not trusted, and a compromised CDN serves whatever bytes it likes.

## Open questions

- Signing: per-pack signature, or a signed index listing packs?
- Provenance UI: badge in the SQL dialog vs. an indicator on the page header?
- A hosted community catalog/index is still planned but not built; the
  in-repo catalog and `CHM_PACK_REGISTRY_URL` remain the two paths.
- Hot reload: packs are startup-only; is that enough for the hosted catalog?
- `minClickhouseVersion`: worth the per-host plumbing described above?
