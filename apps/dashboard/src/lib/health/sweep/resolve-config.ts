/**
 * Sweep context resolution (#2884).
 *
 * Everything the health sweep needs to read ONCE per tick — settings, routes,
 * per-channel config, rules (built-in + custom), threshold/hysteresis
 * overrides, hosts, maintenance/quiet windows, digest window, active ACKs —
 * resolved into a single typed {@link SweepContext}. Extracted verbatim from
 * `runHealthSweep`'s prologue so the orchestrator reads as a pipeline.
 *
 * Every D1-backed read here is best-effort by contract: with no D1 binding
 * (the OSS/self-hosted default) each degrades to its env fallback or an empty
 * list, so an env-only deployment resolves exactly the context it always did.
 */

import type { ClickHouseConfig } from '@chm/clickhouse-client'
import type { CompoundRuleDef } from '@/lib/alerting/compound-rules'
import type { AlertRuleDef, RuleContext } from '@/lib/alerting/rule-registry'
import type { AlertAck } from './../alert-ack-store'
import type { ChannelSettingsMap } from './../alert-channel-settings'
import type { RoutedAlertRoute } from './../alert-routing'
import type { AlertSettings } from './../alert-settings-storage'
import type { MaintenanceWindow } from './../maintenance-windows'
import type { QuietHours } from './../quiet-hours'
import type { ResolvedServerChannels } from './../server-channel-resolve'

import { listActiveAcks } from './../alert-ack-store'
import { resolveDigestWindowMinutes } from './../alert-digest-settings-store'
import { listRoutes } from './../alert-routing'
import { hydrateAlertState } from './../alert-state-persist'
import { alertStateStore } from './../alert-state-store'
import { loadCustomRulesIntoRegistry } from './../custom-rules-store'
import { listEffectiveCustomWebhookConfig } from './../custom-webhook-config'
import { resolveRepeatConfig } from './../declarative/repeat'
import { resolveThresholdOverrides } from './../declarative/thresholds'
import { resolveLogAlertLevel } from './../log-alert-level-store'
import { listWindows } from './../maintenance-windows'
import { applySavedLimits } from './../notification-limits'
import { getNotificationLimits } from './../notification-limits-store'
import { getPagerDutyFallbackRoutingKey } from './../pagerduty-config'
import { listQuietHours } from './../quiet-hours'
import {
  getServerAlertConfig,
  getServerAlertCooldownConfig,
  getServerEnabledRules,
  getServerHysteresisConfig,
  getServerMutedRules,
  getServerNotifyRules,
  getServerSlackCooldownMs,
  getServerSlackSummaryRules,
  isAnyAlertChannelEnabled,
} from './../server-alert-config'
import { resolveServerChannels } from './../server-channel-resolve'
import { getClickHouseConfigs } from '@chm/clickhouse-client'
import { error } from '@chm/logger'
import {
  compoundRuleRegistry,
  topoSortCompound,
} from '@/lib/alerting/compound-rules'
import { bindRule, ruleRegistry } from '@/lib/alerting/rule-registry'
import { parseBool } from '@/lib/config/parse-bool'
import { listInstanceScopedSubscriptionsForEvent } from '@/lib/events/subscription-store'
import { PEERDB_ALERT_RULE_IDS } from '@/lib/peerdb/alert-rule-ids'

/**
 * Owner id the sweep loads routes under. The sweep is a session-less cron
 * job over env-configured hosts (`getClickHouseConfigs()`), never per-user D1
 * connections — same reasoning as `alert-history-store.ts`'s host-only
 * scoping — so it uses the OSS single-tenant convention rather than resolving
 * a Clerk user. Per-user cloud routing over env hosts is not in scope here;
 * see plans/30-per-rule-alert-routing.md open question 3.
 */
export const SWEEP_ROUTING_OWNER_ID = ''

/**
 * ACK scope for the sweep. ownerId '' is the OSS single-tenant scope;
 * multi-tenant owner wiring for the cron sweep is a follow-up — see
 * plans/29-alert-ack-manual-resolution.md.
 */
export const SWEEP_ACK_OWNER_ID = ''

export interface SweepContext {
  settings: AlertSettings
  routes: RoutedAlertRoute[]
  pagerDutyFallbackKey: string
  channels: ResolvedServerChannels
  channelSettings: ChannelSettingsMap
  /** Master switch for dispatch (dedup + every channel incl. the event bus). */
  alertingEnabled: boolean
  /** Re-notify cooldown: global default, per-severity (#4049) and per-rule (#3869) overrides. */
  cooldown: ReturnType<typeof getServerAlertCooldownConfig>
  /** Min value change for a reminder (#4049); `null` = off. */
  repeatMinDelta: Awaited<
    ReturnType<typeof resolveRepeatConfig>
  >['repeatMinDelta']
  /** Cap in ms for reminder back-off (#4049); `null` = off. */
  repeatBackoffMaxMs: number | null
  /** True when the back-off cap was set (env or yaml); else it is the warning-only default. */
  repeatBackoffExplicit?: boolean
  /** Most individual notifications per destination per sweep; `0`/unset = no cap. */
  maxPerDestination?: number
  /** Age in ms at which an open alert joins the daily digest (#4049); `null`/unset = off. */
  longFiringDigestMs?: number | null
  /** Rule ids / globs muted on every channel (#3869). */
  mutedRules: string[]
  /** Opt-in ids / globs for rules shipped with `defaultEnabled: false` (#4070). */
  enabledRules: string[]
  /** Opt-in ids / globs that deliver `signalOnly` rules to channels. */
  notifyRules: string[]
  /** Min gap in ms between live Slack posts to one destination; `0` = off. */
  slackCooldownMs?: number
  /** Rule ids / globs whose warnings reach Slack only in the daily summary. */
  slackSummaryRules?: string[]
  rules: AlertRuleDef[]
  thresholdOverrides: Awaited<ReturnType<typeof resolveThresholdOverrides>>
  hysteresis: ReturnType<typeof getServerHysteresisConfig>
  orderedCompoundRules: CompoundRuleDef[]
  configs: ClickHouseConfig[]
  windows: MaintenanceWindow[]
  quietHours: QuietHours[]
  /** Effective digest buffer window in ms; `0` = time-window mode off. */
  digestWindowMs: number
  acks: AlertAck[]
}

/**
 * Whether a destination exists that `isAnyAlertChannelEnabled()` cannot see:
 * an enabled alert route (D1 or declarative), an enabled custom webhook
 * target, or an enabled instance-scoped webhook subscription for the alert
 * events. `dispatchFinding` fans out to all three, so any of them is reason
 * enough to leave dry-run. Best-effort like every other D1 read in this file:
 * a missing or failing store contributes nothing.
 */
async function hasNonChannelAlertDestinations(
  routes: RoutedAlertRoute[]
): Promise<boolean> {
  if (routes.some((route) => route.enabled)) return true

  const [customTargets, firedSubs, resolvedSubs] = await Promise.all([
    listEffectiveCustomWebhookConfig(SWEEP_ROUTING_OWNER_ID)
      .then((config) => config.targets)
      .catch(() => []),
    listInstanceScopedSubscriptionsForEvent('alert.fired').catch(() => []),
    listInstanceScopedSubscriptionsForEvent('alert.resolved').catch(() => []),
  ])
  return (
    customTargets.some((target) => target.enabled && target.url) ||
    firedSubs.length > 0 ||
    resolvedSubs.length > 0
  )
}

/**
 * Resolve everything the sweep reads once per tick. The await order is
 * significant in exactly one place: `loadCustomRulesIntoRegistry()` must
 * complete before `ruleRegistry.getAll()`, and the durable alert-state
 * hydration only runs when alerting is enabled.
 */
export async function resolveSweepContext(): Promise<SweepContext> {
  const settings = getServerAlertConfig()
  const routes: RoutedAlertRoute[] = await listRoutes(SWEEP_ROUTING_OWNER_ID)
  const pagerDutyFallbackKey = getPagerDutyFallbackRoutingKey()
  // Unified per-channel config (#2665): the D1-persisted UI config, layered
  // over the env readers (D1 row › env fallback per channel). With no D1
  // binding every channel falls through to env, so this is byte-identical to
  // the old direct `getServer*Config()` calls for an env-only deployment.
  const channels = await resolveServerChannels(SWEEP_ROUTING_OWNER_ID)
  // Per-channel overrides (#2661): env `getServerChannelSettings()` overridden
  // by any saved D1 row (#2665). Empty ({}) for a deployment that sets none, so
  // every gate reduces to the historical global `settings.minSeverity`.
  const channelSettings = channels.channelSettings
  // Master switch for `dispatchFinding` (dedup + every channel, INCLUDING the
  // webhook-subscriptions bus). On when ANY destination exists: an env channel
  // (`isAnyAlertChannelEnabled()`), or a non-channel one the env readers cannot
  // see (#2664) -- an alert route, a custom webhook target, an instance-scoped
  // subscription. The bus is its own channel and must fire regardless of
  // whether webhook/PagerDuty/Opsgenie/email/Telegram/ntfy/Twilio/Pushover
  // happen to be set up; those per-channel loops inside `dispatchFinding`
  // already no-op cleanly (empty target lists). An explicit
  // `HEALTH_ALERT_ENABLED=false` is the kill switch and wins over all of them.
  const explicitMaster = parseBool(process.env.HEALTH_ALERT_ENABLED)
  const alertingEnabled =
    explicitMaster === false
      ? false
      : isAnyAlertChannelEnabled() ||
        (await hasNonChannelAlertDestinations(routes))
  const mutedRules = getServerMutedRules()
  const enabledRules = getServerEnabledRules()
  const notifyRules = getServerNotifyRules()

  // Re-sync custom alert rules (plan 32) every sweep tick: unregisters stale
  // `custom:*` ids first, then loads whatever is currently enabled in D1.
  // This is a no-op (built-ins run unaffected) when D1 is unconfigured or the
  // load fails — see `loadCustomRulesIntoRegistry`'s own try/catch.
  await loadCustomRulesIntoRegistry()

  // The log entries rule's SQL depends on the saved level (#4445). Resolve it
  // once for this tick and bind it into the rules; no shared state is read later.
  const ruleCtx: RuleContext = {
    logAlertLevel: (await resolveLogAlertLevel(SWEEP_ROUTING_OWNER_ID)).level,
  }
  const rules = ruleRegistry.getAll().map((rule) => bindRule(rule, ruleCtx))
  const thresholdOverrides = await resolveThresholdOverrides(
    rules.map((r) => r.id)
  )

  // Hysteresis config (#2767): per-check anti-flap knobs. Resolved for every
  // base + compound rule id; dispatch looks up the exact id, then the static
  // base, then `defaults` (compound ids fall through to defaults).
  // Env-configured, like thresholds. The PeerDB ids are dispatched by the
  // alert cycle rather than the ClickHouse rule registry, so they are added
  // explicitly (#4029) — by STATIC base, which is the only id an env var can
  // name (`peerdb-mirror-health:<slug>` carries a colon).
  const ruleIds = [
    ...rules.map((r) => r.id),
    ...compoundRuleRegistry.getAll().map((r) => r.id),
    ...PEERDB_ALERT_RULE_IDS,
  ]
  const hysteresis = getServerHysteresisConfig(ruleIds)
  // Re-notify cooldown (#3869): same resolution shape as hysteresis.
  // Reminder pacing (#4049): `alerts.yaml` `repeat:` over env, per key, with the
  // saved delivery limits (#4444) over both.
  const repeat = applySavedLimits(
    await resolveRepeatConfig(ruleIds),
    await getNotificationLimits(SWEEP_ROUTING_OWNER_ID)
  )
  const cooldown = {
    ...getServerAlertCooldownConfig(ruleIds),
    bySeverity: repeat.bySeverity,
  }
  const {
    repeatMinDelta,
    repeatBackoffMaxMs,
    repeatBackoffExplicit,
    maxPerDestination,
    longFiringDigestMs,
  } = repeat

  // Durable state (#2767): hydrate the in-memory transition/hysteresis store
  // from D1 so streaks + incident timers survive worker restarts. Best-effort —
  // a no-op with no D1 binding (the OSS default), leaving ephemeral memory.
  if (alertingEnabled) await hydrateAlertState(alertStateStore)

  // Compound rules (plan 31): order them once up front so dependency ordering
  // is computed a single time, not per host. A misconfigured compound rule
  // (cycle / unknown dependency) must never break base-rule evaluation — fall
  // back to "no compound rules" and keep going.
  let orderedCompoundRules: CompoundRuleDef[] = []
  try {
    orderedCompoundRules = topoSortCompound(
      compoundRuleRegistry.getAll(),
      rules.map((r) => r.id)
    )
  } catch (err) {
    error('[health-sweep] compound rule ordering failed', err as Error)
  }

  const configs = getClickHouseConfigs()

  // Maintenance windows: loaded once per sweep, best-effort (never throws —
  // listWindows() already degrades to [] on any D1/binding failure).
  // (verify) The sweep runs from a cron context with no signed-in session, so
  // there is no per-tenant owner to resolve here yet — OSS single-tenant
  // ('') is correct today; multi-tenant sweep scoping is a follow-up.
  const windows = await listWindows('')

  // Quiet hours: recurring time-of-day silence windows (#2662), loaded once
  // per sweep alongside maintenance windows. Same best-effort/OSS-single-tenant
  // contract — `listQuietHours` degrades to [] on any D1/binding failure.
  const quietHours = await listQuietHours('')

  // Time-window digest mode (#2663): the effective buffer window (D1 setting ›
  // env `HEALTH_ALERT_DIGEST_MINUTES`). `0` = off; in-pass grouping still runs
  // regardless. Best-effort — resolves to 0 (off) with no D1 binding.
  const digestWindowMinutes = await resolveDigestWindowMinutes(
    SWEEP_ROUTING_OWNER_ID
  )

  // Active operator ACKs (plan 29), loaded once for the whole sweep.
  // `listActiveAcks` never throws — a missing/misconfigured D1 binding
  // (self-hosted/OSS default) resolves to `[]`, so `isAcked` is false
  // everywhere and dispatch behaves exactly as before ACK existed.
  const acks = await listActiveAcks(SWEEP_ACK_OWNER_ID)

  return {
    settings,
    routes,
    pagerDutyFallbackKey,
    channels,
    channelSettings,
    alertingEnabled,
    cooldown,
    repeatMinDelta,
    repeatBackoffMaxMs,
    repeatBackoffExplicit,
    maxPerDestination,
    longFiringDigestMs,
    mutedRules,
    enabledRules,
    notifyRules,
    slackCooldownMs: getServerSlackCooldownMs(),
    slackSummaryRules: getServerSlackSummaryRules(),
    rules,
    thresholdOverrides,
    hysteresis,
    orderedCompoundRules,
    configs,
    windows,
    quietHours,
    digestWindowMs: digestWindowMinutes * 60_000,
    acks,
  }
}
