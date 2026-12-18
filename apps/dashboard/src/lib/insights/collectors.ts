/**
 * Deterministic insight collectors.
 *
 * Each collector runs read-only queries against a single host and returns
 * candidate insights. Collectors NEVER throw — any query failure (missing
 * table, read-only cluster, permission) yields an empty list so the engine
 * degrades gracefully. The SQL/severity heuristics are ported from the agent's
 * anomaly and table-insight tools so the panel matches what the agent reports.
 */

import type { ExplainIndexesInfo } from '@chm/query-advisor-core'
import type { Baseline } from './statistical-baseline'
import type { InsightCandidate, InsightSeverity } from './types'

import { readOnlyQuery } from '../ai/agent/tools/helpers'
import { LOCAL_DATABASE_ENGINES_SQL } from '../clickhouse-local-databases'
import { formatReadableQuantity, formatReadableSize } from '../format-readable'
import { getHostCapabilities } from '../health/capability-cache'
import {
  buildPartsPressureCurrentSql,
  buildPartsPressureProjectionSql,
  type PartsPressureRow,
  projectHoursToThreshold,
} from '../health/parts-pressure'
import { usesReplication } from '../health/replication-usage'
import {
  createFailedProbeMemory,
  type FailedProbeMemory,
  isDeterministicQueryError,
  prepareSampleSql,
} from './explain-probe-memory'
import {
  checkBrokenDetachedParts,
  checkDetachedParts,
  checkFailedDictionaries,
  checkInsertBackpressure,
  checkLongRunningQuery,
  checkPartsPressure,
  checkStuckMutations,
  checkStuckReplicationQueue,
  REPLICATION_QUEUE_STUCK_AGE_SECONDS,
  REPLICATION_QUEUE_STUCK_TRIES,
} from './operational-checks'
import { collectOptimizeUnchanged } from './optimize-unchanged-collector'
import { collectRetentionForecast } from './retention-forecast-collector'
import {
  type AnalyzedQuery,
  selectSchemaOptimizations,
} from './schema-optimizations'
import { refitBaselineIfStale, scoreAnomaly } from './statistical-baseline'
import { collectTtlPartitionHealth } from './ttl-partition-collector'
import { collectTtlRewriteAmplification } from './ttl-rewrite-collector'
import { collectUsage } from './usage-collector'
import { warn } from '@chm/logger'
import { parseExplainIndexes } from '@chm/query-advisor-core'
import { validateSqlQuery } from '@chm/sql-builder'

function extractValue(result: unknown): number | null {
  if (Array.isArray(result) && result.length > 0) {
    const row = result[0] as Record<string, unknown>
    const val = row.value
    const num = typeof val === 'number' ? val : Number(val)
    return Number.isFinite(num) ? num : null
  }
  return null
}

/** Extract a `value` column from every row (used to fit a 7-day baseline). */
function extractSamples(result: unknown): number[] {
  if (!Array.isArray(result)) return []
  const out: number[] = []
  for (const row of result) {
    const val = (row as Record<string, unknown>)?.value
    const num = typeof val === 'number' ? val : Number(val)
    if (Number.isFinite(num)) out.push(num)
  }
  return out
}

async function firstRow(
  sql: string,
  hostId: number
): Promise<Record<string, unknown> | null> {
  try {
    const rows = await readOnlyQuery({ query: sql, hostId })
    return Array.isArray(rows) && rows.length > 0
      ? (rows[0] as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

/** How a metric's raw value is rendered in user-facing copy. */
export type AnomalyUnit = 'bytes' | 'ms' | 'percent' | 'count'

/** Which direction of deviation a check alerts on. */
export type AnomalyCheckDirection = 'above' | 'below' | 'both'

interface AnomalyCheck {
  metric: string
  /** Title used when the current value is ABOVE the baseline. */
  title: string
  /**
   * Title used when the current value is BELOW the baseline. Only reachable for
   * checks whose `alertOn` includes 'below' — present so a direction-agnostic
   * check can never render "spiked" over a drop.
   */
  titleBelow?: string
  /**
   * Which direction of deviation is worth alerting on. Memory/latency/error
   * rate falling below baseline is not a problem, so those are 'above' only and
   * a below-baseline reading is suppressed rather than reported as a warning.
   */
  alertOn: AnomalyCheckDirection
  /** Unit used to humanize the value in the detail copy. */
  unit: AnomalyUnit
  recentQuery: string
  baselineQuery: string
  /**
   * ~7-day, hourly-bucketed history of the same metric `recentQuery` reads,
   * used to fit this check's statistical baseline (see `statistical-baseline.ts`).
   * Must read the *same* underlying metric as `recentQuery`/`baselineQuery` —
   * scoring a value against a baseline fit from a different metric produces a
   * meaningless z-score.
   */
  sampleQuery: string
  /**
   * "What to do" sentence appended to the detail in both the baseline and the
   * static-threshold paths, so every anomaly card ends with a next step.
   */
  advice: string
  /** Render the change into a human detail string (static-threshold fallback path). */
  format: (recent: number, baseline: number, changePct: number) => string
  classify: (changePct: number) => InsightSeverity
}

const round = (n: number) => Math.round(n * 100) / 100

const ANOMALY_CHECKS: AnomalyCheck[] = [
  {
    metric: 'error_rate',
    title: 'Query error rate is climbing',
    alertOn: 'above',
    unit: 'percent',
    recentQuery: `SELECT countIf(type = 'ExceptionWhileProcessing') * 100.0 / nullIf(count(), 0) as value FROM system.query_log WHERE event_time > now() - INTERVAL 1 HOUR`,
    baselineQuery: `SELECT countIf(type = 'ExceptionWhileProcessing') * 100.0 / nullIf(count(), 0) as value FROM system.query_log WHERE event_time BETWEEN now() - INTERVAL 25 HOUR AND now() - INTERVAL 1 HOUR`,
    sampleQuery: `SELECT toStartOfHour(event_time) AS bucket, countIf(type = 'ExceptionWhileProcessing') * 100.0 / nullIf(count(), 0) AS value FROM system.query_log WHERE event_time > now() - INTERVAL 7 DAY GROUP BY bucket HAVING isNotNull(value) ORDER BY bucket`,
    advice:
      'What to do: open the failed queries to find the top exception codes and the users or tables behind them.',
    format: (recent, baseline) =>
      `Error rate in the last hour is ${formatMetricValue(recent, 'percent')} vs a ${formatMetricValue(baseline, 'percent')} 24h baseline.`,
    classify: (pct) => (pct > 100 ? 'critical' : pct > 50 ? 'warning' : 'info'),
  },
  {
    metric: 'query_duration_p95',
    title: 'Queries are slowing down (p95)',
    alertOn: 'above',
    unit: 'ms',
    recentQuery: `SELECT quantile(0.95)(query_duration_ms) as value FROM system.query_log WHERE type = 'QueryFinish' AND event_time > now() - INTERVAL 1 HOUR`,
    baselineQuery: `SELECT quantile(0.95)(query_duration_ms) as value FROM system.query_log WHERE type = 'QueryFinish' AND event_time BETWEEN now() - INTERVAL 25 HOUR AND now() - INTERVAL 1 HOUR`,
    sampleQuery: `SELECT toStartOfHour(event_time) AS bucket, quantile(0.95)(query_duration_ms) AS value FROM system.query_log WHERE type = 'QueryFinish' AND event_time > now() - INTERVAL 7 DAY GROUP BY bucket ORDER BY bucket`,
    advice:
      'What to do: look at the slowest recent query patterns, and check for heavy merges or a new workload competing for CPU and disk.',
    format: (recent, baseline, pct) =>
      `p95 query duration rose ${round(pct)}% — now ${formatMetricValue(recent, 'ms')} vs ${formatMetricValue(baseline, 'ms')} baseline.`,
    classify: (pct) =>
      pct > 200 ? 'critical' : pct > 100 ? 'warning' : 'info',
  },
  {
    metric: 'memory_usage',
    title: 'Memory usage spiked',
    titleBelow: 'Memory usage dropped',
    alertOn: 'above',
    unit: 'bytes',
    // Reads MemoryResident from asynchronous_metric_log (same metric as
    // baselineQuery/sampleQuery below) — a live system.metrics MemoryTracking
    // snapshot would score against a different metric's baseline and produce
    // a meaningless z-score.
    recentQuery: `SELECT avg(value) as value FROM system.asynchronous_metric_log WHERE metric = 'MemoryResident' AND event_time > now() - INTERVAL 1 HOUR`,
    baselineQuery: `SELECT avg(value) as value FROM system.asynchronous_metric_log WHERE metric = 'MemoryResident' AND event_time BETWEEN now() - INTERVAL 25 HOUR AND now() - INTERVAL 1 HOUR`,
    sampleQuery: `SELECT toStartOfHour(event_time) AS bucket, avg(value) AS value FROM system.asynchronous_metric_log WHERE metric = 'MemoryResident' AND event_time > now() - INTERVAL 7 DAY GROUP BY bucket ORDER BY bucket`,
    advice:
      'What to do: find the queries using the most memory, and cap them with max_memory_usage or let large JOINs and GROUP BYs spill to disk.',
    format: (_recent, _baseline, pct) =>
      `Tracked memory is ${round(pct)}% above the 24h average — watch for OOM risk on memory-heavy queries.`,
    classify: (pct) => (pct > 80 ? 'critical' : pct > 40 ? 'warning' : 'info'),
  },
]

/**
 * True when a deviation of the given sign is worth alerting on for a check.
 * A zero deviation is never an alert.
 */
export function alertsOn(
  alertOn: AnomalyCheckDirection,
  deviation: number
): boolean {
  if (deviation === 0) return false
  if (alertOn === 'both') return true
  return alertOn === 'above' ? deviation > 0 : deviation < 0
}

/**
 * Humanize a metric value for user-facing copy — bytes as `2.04 GiB`, durations
 * as `1.2s`/`840ms`, percentages as `3.4%`, counts locale-formatted. Never a raw
 * `2190847074.84`.
 */
export function formatMetricValue(value: number, unit: AnomalyUnit): string {
  switch (unit) {
    case 'bytes':
      return formatReadableSize(value, 2)
    case 'ms':
      return value >= 1000
        ? `${round(value / 1000)}s`
        : `${Math.round(value)}ms`
    case 'percent':
      return `${round(value)}%`
    default:
      return formatReadableQuantity(value, 'long')
  }
}

/** Above this |z|, a baseline-flagged anomaly is 'critical' rather than 'warning'. */
const CRITICAL_Z_THRESHOLD = 4

/** Outcome of reconciling the statistical baseline with the legacy static threshold. */
export interface AnomalySeverityDecision {
  /** `null` means suppress this candidate — it isn't worth surfacing. */
  readonly severity: InsightSeverity | null
  readonly usedBaseline: boolean
  /** z-score when `usedBaseline` is true; `null` otherwise. */
  readonly z: number | null
}

/**
 * Decide whether an anomaly check's current reading is worth surfacing, and at
 * what severity — the single point where the statistical baseline and the
 * legacy static-threshold path are reconciled. Exported so both collectors and
 * tests can reason about it as a pure function (no ClickHouse/store I/O).
 *
 * When a usable baseline exists (`scoreAnomaly(...).usedBaseline`), severity is
 * derived from the z-score: `|z| <= 2` is suppressed — this is what eliminates
 * false positives a fixed percentage threshold produces on a cluster whose
 * normal range differs from the default. `|z| > 4` is `critical`, otherwise
 * `warning`. Falls back to the existing `staticClassify(changePct)` (with
 * `'info'` suppressed, matching pre-baseline behavior) when there is no usable
 * baseline yet — cold start or a degenerate fit — so detection never regresses
 * before enough history accumulates.
 */
export function decideSeverity(
  recent: number,
  changePct: number,
  baseline: Baseline | null,
  staticClassify: (changePct: number) => InsightSeverity,
  alertOn: AnomalyCheckDirection = 'both'
): AnomalySeverityDecision {
  const score = scoreAnomaly(recent, baseline)

  if (score.usedBaseline) {
    if (!score.isAnomaly)
      return { severity: null, usedBaseline: true, z: score.z }
    if (!alertsOn(alertOn, score.z))
      return { severity: null, usedBaseline: true, z: score.z }
    return {
      severity:
        Math.abs(score.z) > CRITICAL_Z_THRESHOLD ? 'critical' : 'warning',
      usedBaseline: true,
      z: score.z,
    }
  }

  if (!alertsOn(alertOn, changePct))
    return { severity: null, usedBaseline: false, z: null }

  const severity = staticClassify(changePct)
  return {
    severity: severity === 'info' ? null : severity,
    usedBaseline: false,
    z: null,
  }
}

/**
 * One-sentence detail for the baseline-backed path.
 *
 * Values are humanized by unit (bytes → `2.04 GiB`) and the σ phrasing is kept
 * to a single readable clause — the full fit (mean / stddev / sample count) is
 * available in the insight detail dialog, not crammed into the card body.
 */
export function formatBaselineDetail(
  check: Pick<AnomalyCheck, 'metric' | 'unit'>,
  recent: number,
  baseline: Baseline,
  z: number
): string {
  const direction = z >= 0 ? 'above' : 'below'
  const current = formatMetricValue(recent, check.unit)
  const typical = formatMetricValue(baseline.mean, check.unit)
  return `Now ${current} — ${round(Math.abs(z))}σ ${direction} its 7-day baseline (typical ~${typical}).`
}

/** Title matching the direction of the deviation, so copy never contradicts the data. */
export function directionalTitle(check: AnomalyCheck, z: number): string {
  return z < 0 && check.titleBelow ? check.titleBelow : check.title
}

async function collectAnomalies(hostId: number): Promise<InsightCandidate[]> {
  const out: InsightCandidate[] = []
  await Promise.all(
    ANOMALY_CHECKS.map(async (check) => {
      try {
        const [recentRes, baselineRes] = await Promise.all([
          readOnlyQuery({ query: check.recentQuery, hostId }).catch(() => null),
          readOnlyQuery({ query: check.baselineQuery, hostId }).catch(
            () => null
          ),
        ])
        const recent = extractValue(recentRes)
        const baselineAvg = extractValue(baselineRes)
        if (recent === null || baselineAvg === null || baselineAvg === 0) return

        const changePct = ((recent - baselineAvg) / Math.abs(baselineAvg)) * 100

        // Best-effort: reuse (or refit, if stale/missing) this metric's
        // statistical baseline. Any failure here resolves to null, which
        // decideSeverity treats the same as cold start — fail-open onto the
        // static classify below.
        const fittedBaseline = await refitBaselineIfStale(
          hostId,
          check.metric,
          () =>
            readOnlyQuery({ query: check.sampleQuery, hostId })
              .then(extractSamples)
              .catch(() => [])
        )

        const decision = decideSeverity(
          recent,
          changePct,
          fittedBaseline,
          check.classify,
          check.alertOn
        )
        if (decision.severity === null) return

        const usedBaseline =
          decision.usedBaseline &&
          fittedBaseline !== null &&
          decision.z !== null

        out.push({
          severity: decision.severity,
          category: 'anomaly',
          metric: check.metric,
          title: directionalTitle(
            check,
            usedBaseline ? (decision.z as number) : changePct
          ),
          detail: `${
            usedBaseline
              ? formatBaselineDetail(
                  check,
                  recent,
                  fittedBaseline as Baseline,
                  decision.z as number
                )
              : check.format(recent, baselineAvg, changePct)
          } ${check.advice}`,
          value: round(usedBaseline ? (decision.z as number) : changePct),
          action: {
            label: 'Open running queries',
            href: '/running-queries',
            prompt: `Why did ${check.metric} change recently on host ${hostId}? Detect anomalies and explain.`,
          },
        })
      } catch {
        // ignore — collector stays best-effort
      }
    })
  )
  return out
}

async function collectStorage(hostId: number): Promise<InsightCandidate[]> {
  const out: InsightCandidate[] = []

  const [
    partsSettled,
    compressionSettled,
    ttlSettled,
    ttlRewriteSettled,
    retentionSettled,
    optimizeUnchangedSettled,
    usageSettled,
  ] = await Promise.allSettled([
    firstRow(
      `SELECT database, table, count() AS value,
       formatReadableSize(sum(bytes_on_disk)) AS size
     FROM system.parts WHERE active
     GROUP BY database, table
     ORDER BY value DESC
     LIMIT 1`,
      hostId
    ),
    firstRow(
      `SELECT database, table,
       round(sum(data_compressed_bytes) * 1.0 / nullIf(sum(data_uncompressed_bytes), 0), 3) AS value,
       formatReadableSize(sum(data_uncompressed_bytes)) AS uncompressed
     FROM system.parts WHERE active
     GROUP BY database, table
     HAVING sum(data_uncompressed_bytes) > 1073741824
     ORDER BY value DESC
     LIMIT 1`,
      hostId
    ),
    collectTtlPartitionHealth(hostId),
    collectTtlRewriteAmplification(hostId),
    collectRetentionForecast(hostId),
    collectOptimizeUnchanged(hostId),
    collectUsage(hostId),
  ])

  const parts = partsSettled.status === 'fulfilled' ? partsSettled.value : null
  if (parts) {
    const partCount = Number(parts.value) || 0
    if (partCount >= 300) {
      out.push({
        severity: partCount >= 1000 ? 'warning' : 'info',
        category: 'storage',
        metric: 'max_active_parts',
        title: `${parts.database}.${parts.table} is fragmented`,
        detail: `${parts.database}.${parts.table} has ${partCount} active parts (${parts.size}). What to do: batch inserts into larger blocks, review the partition key, and run OPTIMIZE only off-peak if merges cannot catch up.`,
        value: partCount,
        action: { label: 'View tables', href: '/tables' },
      })
    }
  }

  const compression =
    compressionSettled.status === 'fulfilled' ? compressionSettled.value : null
  if (compression) {
    const ratio = Number(compression.value) || 0
    if (ratio >= 0.7) {
      out.push({
        severity: 'info',
        category: 'storage',
        metric: 'worst_compression_ratio',
        title: `Poor compression on ${compression.database}.${compression.table}`,
        detail: `${compression.database}.${compression.table} (${compression.uncompressed} uncompressed) compresses to ${Math.round(ratio * 100)}% of its size. What to do: try a better codec (ZSTD, or Delta/DoubleDelta for sequences) and an ORDER BY that groups similar values to reclaim storage.`,
        value: ratio,
        action: {
          label: 'Ask the agent',
          prompt: `Suggest compression improvements for ${compression.database}.${compression.table}.`,
        },
      })
    }
  }

  if (ttlSettled.status === 'fulfilled') {
    out.push(...ttlSettled.value)
  }
  if (ttlRewriteSettled.status === 'fulfilled') {
    out.push(...ttlRewriteSettled.value)
  }
  if (retentionSettled.status === 'fulfilled') {
    out.push(...retentionSettled.value)
  }
  if (optimizeUnchangedSettled.status === 'fulfilled') {
    out.push(...optimizeUnchangedSettled.value)
  }
  if (usageSettled.status === 'fulfilled') {
    out.push(...usageSettled.value)
  }

  return out
}

async function collectReliability(hostId: number): Promise<InsightCandidate[]> {
  const out: InsightCandidate[] = []

  const [readonlySettled, lagSettled] = await Promise.allSettled([
    firstRow(
      `SELECT count() AS value FROM system.replicas WHERE is_readonly`,
      hostId
    ),
    firstRow(
      `SELECT max(absolute_delay) AS value FROM system.replicas`,
      hostId
    ),
  ])

  const readonly =
    readonlySettled.status === 'fulfilled' ? readonlySettled.value : null
  if (readonly) {
    const count = Number(readonly.value) || 0
    if (count > 0) {
      out.push({
        severity: 'critical',
        category: 'reliability',
        metric: 'readonly_replicas',
        title: `${count} replica${count > 1 ? 's are' : ' is'} read-only`,
        detail: `${count} replicated table${count > 1 ? 's' : ''} entered read-only mode — usually a ZooKeeper/Keeper connectivity problem. Writes to these tables are blocked. What to do: check Keeper connectivity and session expiry in the server log; once Keeper is healthy, run SYSTEM RESTART REPLICA on the affected tables.`,
        value: count,
        action: { label: 'View replicas', href: '/replicas' },
      })
    }
  }

  const lag = lagSettled.status === 'fulfilled' ? lagSettled.value : null
  if (lag) {
    const seconds = Number(lag.value) || 0
    if (seconds >= 60) {
      out.push({
        severity: seconds >= 600 ? 'warning' : 'info',
        category: 'reliability',
        metric: 'max_replication_delay',
        title: 'Replication is lagging',
        detail: `The most-delayed replica is ${Math.round(seconds)}s behind. Sustained lag risks stale reads and growing replication queues. What to do: check the replication queue for stuck entries, and look at network, disk, and merge load on the lagging replica.`,
        value: Math.round(seconds),
        action: { label: 'View replicas', href: '/replicas' },
      })
    }
  }

  return out
}

// Cheap point-in-time checks; classification lives in ./operational-checks (pure, unit-tested), this layer owns the SQL.

async function collectOperational(hostId: number): Promise<InsightCandidate[]> {
  const out: InsightCandidate[] = []
  // No replicated table means no queue to be stuck (#4044): skip, don't report.
  const replicationUsed = usesReplication(await getHostCapabilities(hostId))

  const [
    detachedSettled,
    mutationsSettled,
    longRunningSettled,
    dictionariesSettled,
    pressureSettled,
    replicationQueueSettled,
    delayedSettled,
    rejectedSettled,
  ] = await Promise.allSettled([
    // `reason` has existed on system.detached_parts since well before 23.8.
    firstRow(
      `SELECT countIf(startsWith(reason, 'broken')) AS broken, countIf(NOT startsWith(reason, 'broken')) AS other FROM system.detached_parts`,
      hostId
    ),
    firstRow(
      `SELECT count() AS value FROM system.mutations WHERE is_done = 0 AND latest_fail_reason != ''`,
      hostId
    ),
    firstRow(
      `SELECT count() AS value, max(elapsed) AS max_elapsed FROM system.processes WHERE elapsed > 60 AND query NOT ILIKE '%system.processes%'`,
      hostId
    ),
    firstRow(
      `SELECT count() AS value FROM system.dictionaries WHERE status = 'FAILED'`,
      hostId
    ),
    collectPartsPressure(hostId),
    // system.replication_queue only has rows on replicated tables; an empty
    // table yields count 0 and no finding.
    replicationUsed
      ? firstRow(
          `SELECT count() AS value, max(num_tries) AS max_tries FROM system.replication_queue WHERE num_tries > ${REPLICATION_QUEUE_STUCK_TRIES} OR create_time < now() - INTERVAL ${REPLICATION_QUEUE_STUCK_AGE_SECONDS} SECOND`,
          hostId
        )
      : Promise.resolve(null),
    firstRow(
      `SELECT sum(value) AS value FROM system.metrics WHERE metric = 'DelayedInserts'`,
      hostId
    ),
    // system.metric_log is optional (metric_log config); firstRow swallows the
    // error when it is absent and the delayed gauge still drives the check.
    firstRow(
      `SELECT sum(ProfileEvent_RejectedInserts) AS value FROM system.metric_log WHERE event_time > now() - INTERVAL 1 HOUR`,
      hostId
    ),
  ])

  const detached =
    detachedSettled.status === 'fulfilled' ? detachedSettled.value : null
  if (detached) {
    const broken = checkBrokenDetachedParts(Number(detached.broken) || 0)
    if (broken) out.push(broken)
    const other = checkDetachedParts(Number(detached.other) || 0)
    if (other) out.push(other)
  }

  const queue =
    replicationQueueSettled.status === 'fulfilled'
      ? replicationQueueSettled.value
      : null
  if (queue) {
    const candidate = checkStuckReplicationQueue(
      Number(queue.value) || 0,
      Number(queue.max_tries) || 0
    )
    if (candidate) out.push(candidate)
  }

  const delayed =
    delayedSettled.status === 'fulfilled' ? delayedSettled.value : null
  const rejected =
    rejectedSettled.status === 'fulfilled' ? rejectedSettled.value : null
  if (delayed || rejected) {
    const candidate = checkInsertBackpressure(
      Number(delayed?.value) || 0,
      Number(rejected?.value) || 0
    )
    if (candidate) out.push(candidate)
  }

  const mutations =
    mutationsSettled.status === 'fulfilled' ? mutationsSettled.value : null
  if (mutations) {
    const candidate = checkStuckMutations(Number(mutations.value) || 0)
    if (candidate) out.push(candidate)
  }

  const longRunning =
    longRunningSettled.status === 'fulfilled' ? longRunningSettled.value : null
  if (longRunning) {
    const candidate = checkLongRunningQuery(
      Number(longRunning.max_elapsed) || 0,
      Number(longRunning.value) || 0
    )
    if (candidate) out.push(candidate)
  }

  const dictionaries =
    dictionariesSettled.status === 'fulfilled'
      ? dictionariesSettled.value
      : null
  if (dictionaries) {
    const candidate = checkFailedDictionaries(Number(dictionaries.value) || 0)
    if (candidate) out.push(candidate)
  }

  const pressure =
    pressureSettled.status === 'fulfilled' ? pressureSettled.value : null
  if (pressure) out.push(pressure)

  return out
}

/** Parse a projection/fallback query row into a typed PartsPressureRow. */
function toPartsPressureRow(
  raw: Record<string, unknown>,
  hasProjection: boolean
): PartsPressureRow {
  const parts = Number(raw.parts) || 0
  const throwLimit = Number(raw.throw_limit) || 0
  const netRaw = raw.net_parts_per_hour
  const netPartsPerHour = hasProjection
    ? Number.isFinite(Number(netRaw))
      ? Number(netRaw)
      : null
    : null
  const hoursRaw = raw.hours_to_throw
  const hoursToThrow = hasProjection
    ? hoursRaw === null || hoursRaw === undefined || hoursRaw === ''
      ? null
      : Number.isFinite(Number(hoursRaw))
        ? Number(hoursRaw)
        : projectHoursToThreshold(parts, throwLimit, netPartsPerHour)
    : null
  return {
    database: String(raw.database ?? ''),
    table: String(raw.table ?? ''),
    partition: String(raw.partition ?? ''),
    parts,
    throwLimit,
    delayLimit: Number(raw.delay_limit) || 0,
    netPartsPerHour,
    hoursToThrow,
    isDelaying: Number(raw.is_delaying) === 1 || raw.is_delaying === true,
  }
}

/**
 * Worst-partition parts-pressure candidate. Tries the part_log projection first;
 * if that query fails (part_log disabled/missing) it retries the fill-percent
 * fallback so the finding still fires — degraded to a current-count warning.
 */
async function collectPartsPressure(
  hostId: number
): Promise<InsightCandidate | null> {
  const projected = await firstRow(buildPartsPressureProjectionSql(), hostId)
  if (projected) return checkPartsPressure(toPartsPressureRow(projected, true))

  const current = await firstRow(buildPartsPressureCurrentSql(), hostId)
  if (current) return checkPartsPressure(toPartsPressureRow(current, false))

  return null
}

// Reuses the query advisor's `analyzeQuery` on a few heavy recent queries; ranking lives in ./schema-optimizations.

/** How many representative queries to analyze per sweep (bounds ClickHouse round-trips). */
const SCHEMA_OPT_MAX_QUERIES = 3

/**
 * A few of the heaviest recent SELECTs, one per normalized query shape, so the
 * advisor analyzes distinct workloads rather than the same query repeated.
 *
 * The alias is `sample_query`, NOT `query`: `any(query) AS query` makes the
 * SELECT's own alias visible to the WHERE clause, so `query NOT ILIKE …`
 * resolves to the aggregate and the query fails with
 * `Code: 184 ILLEGAL_AGGREGATION: Aggregate function any(query) AS query is
 * found in WHERE` on every ClickHouse whose analyzer is on (24.3+). Renaming is
 * the fix rather than qualifying `query_log.query`, because this string has a
 * single in-module reader (below) and nothing else keys off the column name.
 */
const HEAVY_QUERIES_SQL = `SELECT any(query) AS sample_query,
    toString(normalized_query_hash) AS query_hash
  FROM system.query_log
  WHERE type = 'QueryFinish'
    AND event_time > now() - INTERVAL 24 HOUR
    AND query_kind = 'Select'
    AND read_bytes > 10000000
    AND query NOT ILIKE '%system.%'
    -- EXPLAIN on a query that touches a remote-engine database can block for
    -- minutes inside the remote catalog, before max_execution_time applies
    -- (#4532). Keep only samples whose touched tables all live in a local
    -- database; see clickhouse-local-databases.ts for the allow-list.
    AND NOT hasAny(
      arrayMap(t -> splitByChar('.', t)[1], tables),
      (SELECT groupArray(name) FROM system.databases
        WHERE engine NOT IN (${LOCAL_DATABASE_ENGINES_SQL}))
    )
  GROUP BY normalized_query_hash
  ORDER BY max(read_bytes) DESC
  LIMIT ${SCHEMA_OPT_MAX_QUERIES}`

/** Cap on advisor recommendations included in a weekly health report. */
export const ADVISOR_WEEKLY_REPORT_MAX = 5

/** Query hashes whose EXPLAIN failed; skipped until the entry expires. */
const failedProbes = createFailedProbeMemory()

/**
 * EXPLAIN-only pre-flight for a sampled query. The advisor's own EXPLAINs
 * swallow failures after `fetchData` has already logged them at error level,
 * so a sample that cannot be explained is detected here first, once.
 */
type ExplainProbe =
  | { ok: true; explain: ExplainIndexesInfo | null }
  | { ok: false; deterministic: boolean; message: string }

async function canExplain(hostId: number, sql: string): Promise<ExplainProbe> {
  try {
    const rows = (await readOnlyQuery({
      query: `EXPLAIN PLAN indexes = 1 ${sql}`,
      hostId,
      quiet: true,
    })) as Array<{ explain: string }>
    return {
      ok: true,
      explain: parseExplainIndexes(rows.map((r) => r.explain)),
    }
  } catch (err) {
    return {
      ok: false,
      deterministic: isDeterministicQueryError(err),
      message: err instanceof Error ? err.message : String(err),
    }
  }
}

/** The advisor's own guard; a sample it rejects is never sent to the cluster. */
function passesSqlValidator(sql: string): boolean {
  try {
    validateSqlQuery(sql)
    return true
  } catch {
    return false
  }
}

export async function collectSchemaOptimizations(
  hostId: number,
  memory: FailedProbeMemory = failedProbes
): Promise<InsightCandidate[]> {
  try {
    const rows = await readOnlyQuery({
      query: HEAVY_QUERIES_SQL,
      hostId,
    }).catch(() => null)
    if (!Array.isArray(rows) || rows.length === 0) return []

    const samples: Array<{ key: string | null; sql: string }> = []
    for (const row of rows) {
      const { sample_query, query_hash } = (row ?? {}) as Record<
        string,
        unknown
      >
      if (typeof sample_query !== 'string') continue
      const sql = prepareSampleSql(sample_query)
      if (!sql) continue
      if (!passesSqlValidator(sql)) continue
      // No hash, no safe key: probe it every sweep rather than key on the SQL.
      const key =
        typeof query_hash === 'string' ? `${hostId}:${query_hash}` : null
      if (key && memory.has(key)) continue
      samples.push({ key, sql })
    }
    if (samples.length === 0) return []

    // Dynamic import (like advisor-tools.ts) keeps the heavy recommendation
    // engine out of anything that merely imports the collectors module.
    const { analyzeQuery } = await import('../ai/advisor/recommendation-engine')

    const analyzed = await Promise.all(
      samples.map(async ({ key, sql }): Promise<AnalyzedQuery | null> => {
        try {
          const probe = await canExplain(hostId, sql)
          if (!probe.ok) {
            const remember = probe.deterministic && key !== null
            if (probe.deterministic && key !== null) memory.add(key)
            warn(
              `[insights] schema optimizations: EXPLAIN failed for a sampled query (${probe.message.slice(0, 200)}); ${remember ? 'skipping it for 24h' : 'retrying next sweep'}`
            )
            return null
          }
          const res = await analyzeQuery({
            hostId,
            sql,
            explain: probe.explain,
          })
          if (!res.ok || res.recommendations.length === 0) return null
          return {
            database: res.database,
            table: res.table,
            recommendations: res.recommendations,
          }
        } catch {
          return null
        }
      })
    )

    return selectSchemaOptimizations(
      analyzed.filter((a): a is AnalyzedQuery => a !== null)
    )
  } catch {
    return []
  }
}

/**
 * Ranked query-advisor recommendations for the weekly report. Runs the same
 * read-only advisor pipeline as the insights collector but caps output for
 * report delivery cost control.
 */
export async function collectAdvisorRecommendations(
  hostId: number,
  max = ADVISOR_WEEKLY_REPORT_MAX
): Promise<InsightCandidate[]> {
  const candidates = await collectSchemaOptimizations(hostId)
  return candidates.slice(0, max)
}

/**
 * Run all collectors for a host and return de-duplicated candidates,
 * highest severity first.
 */
export async function collectInsights(
  hostId: number
): Promise<InsightCandidate[]> {
  const groups = await Promise.all([
    collectAnomalies(hostId).catch(() => []),
    collectStorage(hostId).catch(() => []),
    collectReliability(hostId).catch(() => []),
    collectOperational(hostId).catch(() => []),
    collectSchemaOptimizations(hostId).catch(() => []),
  ])

  const seen = new Set<string>()
  const merged: InsightCandidate[] = []
  for (const candidate of groups.flat()) {
    const dedupeKey = `${candidate.category}:${candidate.metric ?? candidate.title}`
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)
    merged.push(candidate)
  }

  const rank: Record<InsightSeverity, number> = {
    critical: 0,
    warning: 1,
    info: 2,
  }
  return merged.sort((a, b) => rank[a.severity] - rank[b.severity])
}
