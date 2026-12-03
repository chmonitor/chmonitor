import type { DispatchFindingParams } from './sweep/dispatch'
import type { SweepContext } from './sweep/resolve-config'
import type {
  HostSweepResult,
  SweepFinding,
  SweepHostSummary,
} from './sweep/run-host'

import { flushAlertState } from './alert-state-persist'
import { alertStateStore } from './alert-state-store'
import { createDispatcher } from './sweep/dispatch'
import { loadSweepCustomTargets } from './sweep/dispatch/channels/custom-targets'
import { resolveSweepContext } from './sweep/resolve-config'
import { hostLabel, runHostSweep } from './sweep/run-host'
import { debug } from '@chm/logger'
import { registerBuiltinRules } from '@/lib/alerting/builtin-rules'
import { parseBool } from '@/lib/config/parse-bool'
import { generatePeerDBInsights } from '@/lib/insights/generate-peerdb-insights'
import { generatePostgresInsights } from '@/lib/insights/generate-postgres-insights'
import { mapWithPool } from '@/lib/peerdb/sweep-pool'

// Register pluggable alert rules into the global ruleRegistry once at module
// load. The sweep drives itself from `ruleRegistry.getAll()`; the /health page
// UI is driven independently by the (matching) HEALTH_CHECKS definitions.
registerBuiltinRules()

export type { SweepFinding, SweepHostSummary }

// Public surface of this module — the pure decision→history-record mapping
// lives with the dispatch pipeline now (#2884) but is still exported here.
export { buildAlertEventRecord } from './sweep/dispatch'

export interface SweepSummary {
  ranAt: string
  enabled: boolean
  /**
   * True when ANY webhook delivery path is active: the legacy
   * `HEALTH_ALERT_WEBHOOK_URL`, at least one enabled named target (env,
   * declarative config, or DB), or at least one enabled per-rule webhook
   * route (each route carries its own `channelUrl`).
   */
  webhookConfigured: boolean
  /** Enabled named webhook targets the dispatcher fans out to (excludes the legacy URL). */
  webhookTargets: number
  /**
   * Distinct URLs of enabled `webhook`-provider routes that are not already a
   * named target (excludes the legacy URL; PagerDuty/Telegram/ntfy/Pushover
   * routes are separate providers and not counted).
   */
  webhookRoutes: number
  /** Whether `HEALTH_ALERT_EMAIL_*` env vars resolve to a usable email config. */
  emailConfigured: boolean
  minSeverity: 'warning' | 'critical'
  hostsChecked: number
  totalChecks: number
  totalFindings: number
  alertsDispatched: number
  /** Alerts suppressed by the dedup state store (already-firing conditions). */
  alertsSuppressed: number
  /** Of `alertsSuppressed`, how many were gated by an active maintenance window. */
  maintenanceSuppressed: number
  /** Of `alertsSuppressed`, how many were gated by an active quiet-hours window. */
  quietHoursSuppressed: number
  /** Notify-worthy alerts suppressed by an active operator ACK (plan 29). */
  ackedSuppressed: number
  /** Notify-worthy alerts suppressed because the rule is muted (#3869). */
  mutedSuppressed: number
  /** Notify-worthy alerts of signal-only rules, never delivered (see `HEALTH_ALERT_NOTIFY_RULES`). */
  signalOnlySuppressed: number
  /** Recovery notifications sent for conditions that returned to ok. */
  recoveries: number
  /**
   * Findings parked in the time-window digest buffer this tick (#2663) instead
   * of dispatched — non-critical findings when digest window mode is on.
   */
  digestBuffered: number
  /**
   * Groupable deliveries flushed this tick — buffered entries whose window
   * closed, delivered (and grouped) now (#2663).
   */
  digestFlushed: number
  /** Individual notifications rolled into a per-destination storm summary. */
  cappedNotifications: number
  /** Storm summary messages sent (one per capped destination). */
  stormSummaries: number
  /** Emails successfully sent (only counted when email is configured). */
  emailsDispatched: number
  /** Total AI insights generated and persisted across all hosts. */
  insightsGenerated: number
  hosts: SweepHostSummary[]
  findings: SweepFinding[]
}

/**
 * Autonomous health sweep: runs every registered alert rule over ALL hosts,
 * classifies severity from each rule's thresholds (with env overrides), and
 * dispatches a notification for any finding at or above the configured minimum
 * severity — but only when the dedup state store says the alert is genuinely
 * new, escalated, past its cooldown, or a recovery. A persistent condition no
 * longer notifies on every run.
 *
 * This function is the orchestrator only — a four-stage pipeline (#2884):
 *
 *  1. {@link resolveSweepContext} (`sweep/resolve-config.ts`) — settings,
 *     routes, per-channel config, rules, thresholds/hysteresis, hosts,
 *     maintenance/quiet windows, digest window, ACKs.
 *  2. {@link createDispatcher} (`sweep/dispatch/`) — dedup decision,
 *     suppression gates (`sweep/suppression.ts`), per-channel fan-out
 *     (`sweep/dispatch/channels/*`), digest grouping (`sweep/dispatch/digest.ts`),
 *     alert-history audit.
 *  3. {@link runHostSweep} (`sweep/run-host.ts`) — per-host base + compound
 *     rule evaluation, feeding each result to the dispatcher.
 *  4. Aggregation into {@link SweepSummary}.
 *
 * Destinations, fail-open contracts and the D1-absent (OSS/env-only) path are
 * documented on each stage's module. Disabled (no channel configured, or
 * `HEALTH_ALERT_ENABLED` explicitly false) → rules still run, alerts (including the webhook-subscriptions bus)
 * are skipped entirely.
 */
export async function runHealthSweep(): Promise<SweepSummary> {
  const ranAt = new Date().toISOString()
  const ctx = await resolveSweepContext()
  const { dispatchFinding, flushDigests, flushBusEvents, counters } =
    await createDispatcher(ctx)

  const hosts: SweepHostSummary[] = []
  const findings: SweepFinding[] = []
  let insightsGenerated = 0

  // Insight sweeps never dispatch, so they run alongside the host sweep.
  const [hostResults, pgInsights, peerdbInsights] = await Promise.all([
    sweepHosts(ctx.configs, ctx, dispatchFinding),
    runPostgresInsightSweep(),
    runPeerDBInsightSweep(),
  ])
  for (const result of hostResults) {
    hosts.push(result.summary)
    findings.push(...result.findings)
    insightsGenerated += result.insightsGenerated
  }
  insightsGenerated += pgInsights + peerdbInsights

  // PeerDB alert cycle (#3413): read-only mirror collection → classify →
  // format → validate → audit → deterministic investigation → the SAME
  // dispatcher (persistent dedup, suppression gates, channel fan-out) as the
  // host loop above. Findings join the sweep summary; dispatch reuses the
  // in-pass digest buckets flushed below.
  const peerdbResult = await runPeerDBAlertSweep(
    dispatchFinding,
    ctx.alertingEnabled
  )
  findings.push(...peerdbResult.findings)
  hosts.push(peerdbResult.summary)

  // Flush all buffered groupable deliveries (#2663): send one combined message
  // per target that received >1 finding, then commit + count each deferred
  // finding. Runs after every host so grouping spans the whole pass.
  await flushDigests()
  // Settle outbound webhook-subscriptions bus deliveries (#2664, #3761).
  await flushBusEvents()

  // Persist the post-sweep transition/hysteresis state to D1 (#2767) so the
  // next tick (even after a restart) resumes streaks + incident timers. Runs
  // after flushDigests so deferred commits are already applied. Best-effort.
  if (ctx.alertingEnabled) await flushAlertState(alertStateStore)

  // Same loader the dispatcher fans out to, so the summary matches delivery.
  const activeTargets = (await loadSweepCustomTargets()).filter(
    (t) => t.enabled && t.url
  )
  const webhookTargets = activeTargets.length
  // A route owns its destination URL (`AlertRoute.channelUrl`), so it delivers
  // even with no legacy URL and no named target. Count each distinct URL once,
  // skipping any URL a named target already delivers to.
  const targetUrls = new Set(activeTargets.map((t) => t.url))
  const webhookRoutes = new Set(
    ctx.routes
      .filter((r) => r.enabled && r.provider === 'webhook' && r.channelUrl)
      .map((r) => r.channelUrl)
      .filter((url) => !targetUrls.has(url))
  ).size

  return {
    ranAt,
    enabled: ctx.alertingEnabled,
    webhookConfigured:
      Boolean(ctx.channels.webhookUrl) ||
      webhookTargets > 0 ||
      webhookRoutes > 0,
    webhookTargets,
    webhookRoutes,
    emailConfigured: ctx.channels.email !== null,
    minSeverity: ctx.settings.minSeverity,
    hostsChecked: ctx.configs.length,
    totalChecks: hosts.reduce((sum, h) => sum + h.checksRun, 0),
    totalFindings: findings.length,
    alertsDispatched: counters.alertsDispatched,
    alertsSuppressed: counters.alertsSuppressed,
    maintenanceSuppressed: counters.maintenanceSuppressed,
    quietHoursSuppressed: counters.quietHoursSuppressed,
    ackedSuppressed: counters.ackedSuppressed,
    mutedSuppressed: counters.mutedSuppressed,
    signalOnlySuppressed: counters.signalOnlySuppressed,
    recoveries: counters.recoveries,
    digestBuffered: counters.digestBuffered,
    digestFlushed: counters.digestFlushed,
    cappedNotifications: counters.cappedNotifications,
    stormSummaries: counters.stormSummaries,
    emailsDispatched: counters.emailsDispatched,
    insightsGenerated,
    hosts,
    findings,
  }
}

/** Hosts whose rules are evaluated at the same time (#3798). */
export const HOST_SWEEP_CONCURRENCY = 3

/**
 * Evaluate every host with bounded concurrency, then dispatch (#3798).
 *
 * Rule evaluation is the slow part (SQL on each host), so it runs up to
 * {@link HOST_SWEEP_CONCURRENCY} hosts at once with dispatch calls queued per
 * host. The dispatcher owns shared mutable state (dedup/hysteresis store,
 * digest buckets, counters), so the queued calls are replayed one at a time
 * in host order: dispatch sees exactly the sequence the serial loop produced.
 * A host that throws becomes an errored summary instead of failing the sweep.
 */
export async function sweepHosts(
  configs: SweepContext['configs'],
  ctx: SweepContext,
  dispatch: (params: DispatchFindingParams) => Promise<void>,
  runHost: typeof runHostSweep = runHostSweep
): Promise<HostSweepResult[]> {
  const outcomes = await mapWithPool(
    configs,
    HOST_SWEEP_CONCURRENCY,
    async (config) => {
      const queued: DispatchFindingParams[] = []
      try {
        const result = await runHost(config, ctx, async (params) => {
          queued.push(params)
        })
        return { result, queued }
      } catch (err) {
        debug(
          `[health-sweep] host ${config.id} sweep failed`,
          err instanceof Error ? err.message : String(err)
        )
        const result: HostSweepResult = {
          summary: {
            hostId: config.id,
            hostName: hostLabel(config),
            checksRun: 0,
            findings: 0,
            errored: 1,
            skipped: 0,
          },
          findings: [],
          insightsGenerated: 0,
        }
        return { result, queued }
      }
    }
  )

  const results: HostSweepResult[] = []
  for (const outcome of outcomes) {
    // No signal is passed to the pool, so every item completes.
    if (outcome.kind !== 'done') continue
    const { result, queued } = outcome.value
    for (const params of queued) {
      try {
        await dispatch(params)
      } catch (err) {
        result.summary.errored++
        debug(
          `[health-sweep] check "${params.ruleId}" failed on host ${params.hostId}`,
          err instanceof Error ? err.message : String(err)
        )
      }
    }
    results.push(result)
  }
  return results
}

/**
 * PeerDB AI insights (cross-source, env-gated). Runs alongside the host sweep
 * on the dedicated PeerDB collector path (NOT the SQL-rule sweep — PeerDB has
 * no `AlertRuleDef.sql`; its health comes from the read-only flow-api). Gated
 * on `PEERDB_API_URL` being set AND the flow-api being readable: unconfigured
 * or unreachable PeerDB contributes 0 insights. Fully isolated — a PeerDB
 * failure can never break the ClickHouse/Postgres sweeps. Per-connection
 * (`?connection=<id>`) sweep is out of v1; this covers the env-wide deployment
 * only.
 */
async function runPeerDBInsightSweep(): Promise<number> {
  try {
    const { getPeerDBConfig } = await import('@/lib/peerdb/peerdb-config')
    if (getPeerDBConfig() === null) return 0
  } catch {
    return 0
  }
  try {
    const peerdbInsights = await generatePeerDBInsights()
    return peerdbInsights.length
  } catch (err) {
    debug(
      '[health-sweep] peerdb insight generation failed',
      err instanceof Error ? err.message : String(err)
    )
    return 0
  }
}

export { runPeerDBInsightSweep as __runPeerDBInsightSweepForTests }

/**
 * PeerDB alert sweep (issue #3413).
 *
 * Runs AFTER the ClickHouse host loop on the dedicated read-only PeerDB
 * collector path (PeerDB has no `AlertRuleDef.sql`; its health comes from the
 * flow-api). Gated on `PEERDB_API_URL` being set: unconfigured PeerDB
 * contributes zero findings and zero dispatches. Fully isolated — a PeerDB
 * failure (unreachable flow-api, malformed payloads, or any bug in the alert
 * cycle itself) can never break the ClickHouse/Postgres sweeps: every failure
 * mode degrades to counters.
 *
 * `CHM_FEATURE_PEERDB_ENABLED=false` skips the cycle entirely.
 *
 * Delivery (`dispatch`) is only passed when the sweep's master alerting
 * switch is on; otherwise the cycle evaluates + audits dry-run and the
 * findings still surface in the summary.
 */
async function runPeerDBAlertSweep(
  dispatchFinding: (params: DispatchFindingParams) => Promise<void>,
  alertingEnabled: boolean
): Promise<{ findings: SweepFinding[]; summary: SweepHostSummary }> {
  const empty = (): {
    findings: SweepFinding[]
    summary: SweepHostSummary
  } => ({
    findings: [],
    summary: {
      hostId: -1,
      hostName: 'peerdb',
      checksRun: 0,
      findings: 0,
      errored: 0,
      skipped: 0,
    },
  })
  // Feature kill-switch: the same CHM_FEATURE_PEERDB_ENABLED check the agent
  // tool gate uses (`peerdbKillSwitch`, lib/ai/agent/integration-tools-gate.ts).
  // parseBool grammar: false/0/no/off disables.
  if (parseBool(process.env.CHM_FEATURE_PEERDB_ENABLED) === false)
    return empty()
  try {
    const { getPeerDBConfig } = await import('@/lib/peerdb/peerdb-config')
    if (getPeerDBConfig() === null) return empty()
  } catch {
    return empty()
  }
  try {
    const { runPeerDBAlertCycle } = await import('@/lib/peerdb/alert-cycle')
    // Per-mirror rules (#3699): Alert Settings + alerts.yaml `peerdbRules`,
    // OSS single-tenant owner like the other sweep-side settings reads.
    // `listPeerDBRules` never throws; no rules = default thresholds.
    const { listPeerDBRules } = await import('@/lib/peerdb/alert-rules-store')
    const rules = await listPeerDBRules('')
    const cycle = await runPeerDBAlertCycle({
      rules,
      // Real delivery: the sweep dispatcher (persistent dedup via the
      // hydrated alert-state store, suppression gates, channel fan-out).
      // `dryRun: false` is what arms it — the default (true) only audits.
      dispatch: alertingEnabled ? dispatchFinding : undefined,
      dryRun: !alertingEnabled,
    })
    return {
      findings: cycle.findings,
      summary: {
        hostId: -1,
        hostName: 'peerdb',
        checksRun: cycle.mirrorsChecked,
        findings: cycle.findings.length,
        errored: cycle.errored,
        skipped: 0,
      },
    }
  } catch (err) {
    debug(
      '[health-sweep] peerdb alert cycle failed',
      err instanceof Error ? err.message : String(err)
    )
    const out = empty()
    out.summary.errored = 1
    return out
  }
}

/**
 * Postgres AI insights (cross-source, env-gated). Runs alongside the ClickHouse
 * loop and only when CHM_FEATURE_POSTGRES_SOURCE is on — fail-closed, exactly
 * like the agent's Postgres tools. Iterates the env-configured Postgres
 * sources (`POSTGRES_*` lists) and generates insights per source. Wrapped so a
 * Postgres failure can never break the ClickHouse sweep.
 */
async function runPostgresInsightSweep(): Promise<number> {
  if (parseBool(process.env.CHM_FEATURE_POSTGRES_SOURCE) !== true) return 0
  let generated = 0
  try {
    const { getPostgresConfigs } = await import('@chm/postgres-client')
    const pgConfigs = getPostgresConfigs()
    for (const pgConfig of pgConfigs) {
      try {
        const pgInsights = await generatePostgresInsights(pgConfig.id)
        generated += pgInsights.length
      } catch (err) {
        debug(
          `[health-sweep] postgres insight generation failed on pg source ${pgConfig.id}`,
          err instanceof Error ? err.message : String(err)
        )
      }
    }
  } catch (err) {
    debug(
      '[health-sweep] postgres insight sweep skipped',
      err instanceof Error ? err.message : String(err)
    )
  }
  return generated
}
