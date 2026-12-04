/**
 * Log alert levels from `alerts.yaml` `logAlerts:` (#4445). The stores put
 * them between the saved value and the env var: saved > file > env > default.
 */

import type { DeclarativeLogAlerts } from './schema'

import { readHealthConfigLayers } from './sources'

/** What the config file declares; empty when it says nothing. Never throws. */
export async function readDeclaredLogAlerts(): Promise<DeclarativeLogAlerts> {
  for (const layer of await readHealthConfigLayers()) {
    if (layer.source === 'file') return layer.data.logAlerts ?? {}
  }
  return {}
}
