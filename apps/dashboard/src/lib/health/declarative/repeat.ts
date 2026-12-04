/**
 * Effective reminder pacing for the sweep (#4049): per-severity cooldown,
 * per-rule min delta, the back-off cap, and the long-firing digest age, from `alerts.yaml` `repeat:` and
 * the `HEALTH_ALERT_*` env vars.
 *
 * Like thresholds there is no D1 layer, so the chain is `file > env > default`
 * per key. Specificity still comes first within a setting, as it always did
 * for env: a per-rule min delta (file, then env) beats the global min delta
 * (file, then env).
 */

import type { DeclarativeRepeat } from './schema'

import {
  DEFAULT_BACKOFF_MAX_MINUTES,
  DEFAULT_MAX_PER_DESTINATION,
} from '../server-alert-config'
import { readHealthConfigLayers, warnOnce } from './sources'

export interface ResolvedRepeatConfig {
  /** Per-severity re-notify cooldown in ms; only explicit overrides. */
  bySeverity: Partial<Record<'warning' | 'critical', number>>
  repeatMinDelta: {
    default: number | null
    byRule: Record<string, number | null>
  }
  /** Back-off cap in ms; on by default (24 h), `null` = off (explicit 0). */
  repeatBackoffMaxMs: number | null
  /** True when env or `alerts.yaml` set the cap; the default applies to warnings only. */
  repeatBackoffExplicit: boolean
  /** Most individual notifications per destination per sweep; `0` = no cap. */
  maxPerDestination: number
  /** Age in ms at which an open alert joins the daily digest; `null` = off. */
  longFiringDigestMs: number | null
}

export async function resolveRepeatConfig(
  ruleIds: readonly string[]
): Promise<ResolvedRepeatConfig> {
  // Lowest precedence first: env, then file.
  const layers: DeclarativeRepeat[] = []
  for (const layer of await readHealthConfigLayers({ ruleIds })) {
    if (layer.data.repeat) layers.push(layer.data.repeat)
  }
  const known = new Set(ruleIds)

  const bySeverity: ResolvedRepeatConfig['bySeverity'] = {}
  let globalDelta: number | null = null
  const ruleDelta: Record<string, number> = {}
  let backoffMinutes = DEFAULT_BACKOFF_MAX_MINUTES
  let backoffExplicit = false
  let maxPerDestination = DEFAULT_MAX_PER_DESTINATION
  let digestHours: number | null = null
  for (const repeat of layers) {
    const { warning, critical } = repeat.cooldownMinutes ?? {}
    if (warning !== undefined) bySeverity.warning = warning * 60_000
    if (critical !== undefined) bySeverity.critical = critical * 60_000
    if (repeat.minDelta !== undefined) globalDelta = repeat.minDelta
    for (const [rule, delta] of Object.entries(repeat.minDeltaByRule ?? {})) {
      if (!known.has(rule)) {
        // A caller that passes no ids reads only the instance-wide keys.
        if (known.size > 0) {
          warnOnce(
            `[health-config] Skipping repeat.minDeltaByRule.${rule}: no registered alert rule with that id`
          )
        }
        continue
      }
      ruleDelta[rule] = delta
    }
    if (repeat.backoffMaxMinutes !== undefined) {
      backoffMinutes = repeat.backoffMaxMinutes
      backoffExplicit = true
    }
    if (repeat.maxPerDestination !== undefined)
      maxPerDestination = repeat.maxPerDestination
    if (repeat.longFiringDigestHours !== undefined)
      digestHours = repeat.longFiringDigestHours
  }

  const byRule: Record<string, number | null> = {}
  for (const id of ruleIds) byRule[id] = ruleDelta[id] ?? globalDelta
  return {
    bySeverity,
    repeatMinDelta: { default: globalDelta, byRule },
    repeatBackoffMaxMs: backoffMinutes === 0 ? null : backoffMinutes * 60_000,
    repeatBackoffExplicit: backoffExplicit,
    maxPerDestination,
    longFiringDigestMs: digestHours === null ? null : digestHours * 3_600_000,
  }
}
