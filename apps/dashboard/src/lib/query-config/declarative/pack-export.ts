/**
 * Pack export — turn the built-in declarative catalog into a pack manifest.
 *
 * The exported manifest is the starting point for an author: export it, edit
 * it, validate it by pointing `CHM_PACK_REGISTRY_URL` at it, then contribute
 * the useful entries back. It is validated with the loader's own
 * `packManifestSchema` (imported, never duplicated) so an export can never
 * drift from what the loader accepts.
 */

import type { QueryPackManifest } from './pack-registry'

import { DECLARATIVE_CATALOG } from './catalog'
import { packManifestSchema } from './pack-registry'

/**
 * Serialize the built-in declarative catalog into a pack manifest.
 *
 * Every catalog entry is already a valid `DeclarativeQueryConfig`; the loader
 * re-validates each one when the pack is read back in.
 *
 * @param meta - Pack identity, plus an optional minimum chmonitor version.
 * @returns A manifest the pack loader accepts (`CHM_PACK_REGISTRY_URL`).
 */
export function exportBuiltInPack(meta: {
  name: string
  version: string
  minChmVersion?: string
}): QueryPackManifest {
  const manifest = {
    name: meta.name,
    version: meta.version,
    ...(meta.minChmVersion === undefined
      ? {}
      : { minChmVersion: meta.minChmVersion }),
    queries: Object.values(DECLARATIVE_CATALOG),
  }

  return packManifestSchema.parse(manifest)
}
