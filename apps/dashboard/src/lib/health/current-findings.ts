/**
 * Read-only "current findings" snapshot for the Active Alerts panel (plan 29).
 *
 * The health sweep (`server-sweep.ts`) computes findings AND dispatches
 * webhooks in the same pass, with no cache of the last result — there was no
 * safe way to ask "what's firing right now" without triggering a real sweep
 * (and its webhook fan-out). This module runs the SAME rule-evaluation logic
 * (rule registry + threshold classification) in a dry-run, read-only mode: no
 * dedup-state writes, no webhook, no insights generation, no alert-history
 * writes. It reuses the sweep's batched KPI path and host concurrency, and
 * keeps its own small single-rule query helper rather than importing the rest
 * of the sweep's internals, so this addition doesn't widen the diff on that
 * heavily-contended file.
 *
 * Plan 188: the panel polls this every 30s, so it now costs what the cron
 * sweep costs, not one statement per rule per host. The scalar rules ride the
 * sweep's batched `UNION ALL` (`./batch-kpi.ts`, with the same per-rule
 * fallback when the batch cannot be read), and hosts are evaluated with the
 * same bounded concurrency (`mapWithPool` + `HOST_SWEEP_CONCURRENCY`). What is
 * reported is unchanged: same rules, same gates, same per-rule isolation,
 * same finding order.
 */

import type { ClickHouseConfig } from '@chm/clickhouse-client'
import type { AlertRuleDef } from '@/lib/alerting/rule-registry'
import type { ThresholdOverride } from './server-alert-config'

import { partitionRulesForSweep } from './batch-kpi'
import { getExistingTables, getHostCapabilities } from './capability-cache'
import { resolveThresholdOverrides } from './declarative/thresholds'
import { resolveLogAlertLevel } from './log-alert-level-store'
import { ruleAppliesToHost } from './replication-usage'
import { getServerEnabledRules } from './server-alert-config'
import { HOST_SWEEP_CONCURRENCY } from './server-sweep'
import { runBatchedKpis } from './sweep/run-host'
import { isRuleEnabled } from './sweep/suppression'
import { fetchData, getClickHouseConfigs } from '@chm/clickhouse-client'
import { redactHostCredentials } from '@chm/clickhouse-client/redact-host'
import { registerBuiltinRules } from '@/lib/alerting/builtin-rules'
import {
  bindRule,
  classifyValue,
  parseAffectedNames,
  ruleLabel,
  ruleRegistry,
} from '@/lib/alerting/rule-registry'
import { mapWithPool } from '@/lib/peerdb/sweep-pool'

registerBuiltinRules()

export interface CurrentFinding {
  hostId: number
  hostName: string
  ruleId: string
  title: string
  severity: 'warning' | 'critical'
  value: number | null
  label: string
  /** Up to 5 names behind a count-only rule (`affectedKey`); cluster-originated. */
  affected: string[]
}

function hostLabel(config: ClickHouseConfig): string {
  return config.customName?.trim() || redactHostCredentials(config.host)
}

async function runRuleQuery(
  sql: string,
  valueKey: string,
  hostId: number,
  settings?: AlertRuleDef['clickhouseSettings'],
  affectedKey?: string
): Promise<{ value: number | null; affected: string[] }> {
  const result = await fetchData<Array<Record<string, unknown>>>({
    query: sql,
    hostId,
    format: 'JSONEachRow',
    clickhouse_settings: { ...settings, readonly: '1' },
  })
  if (result.error) throw new Error(result.error.message)
  const rows = result.data
  if (!Array.isArray(rows) || rows.length === 0)
    return { value: 0, affected: [] }
  const affected = affectedKey ? parseAffectedNames(rows[0]?.[affectedKey]) : []
  const raw = rows[0]?.[valueKey]
  if (raw === null || raw === undefined || raw === '')
    return { value: null, affected }
  const num = Number(raw)
  return { value: Number.isFinite(num) ? num : null, affected }
}

/**
 * Snapshot one host: capability + optional-table gates, one batched statement
 * for the scalar rules (with per-rule fallback when it cannot be read), and
 * the unchanged per-rule classification.
 */
async function findHostFindings(
  config: ClickHouseConfig,
  rules: readonly AlertRuleDef[],
  thresholdOverrides: Record<string, ThresholdOverride>
): Promise<CurrentFinding[]> {
  const name = hostLabel(config)
  const findings: CurrentFinding[] = []

  const tables = await getExistingTables(config.id)
  const capabilities = await getHostCapabilities(config.id)

  const active = rules.filter((rule) => ruleAppliesToHost(rule, capabilities))
  // Same split as the sweep: skips an optional rule only when we positively
  // know its table is absent, and keeps rules with per-rule settings (or
  // heavy/non-nestable SQL) on their own statement.
  const { batched, skipped } = partitionRulesForSweep(active, tables)
  const batchedIds = new Set(batched.map((kpi) => kpi.ruleId))
  const skippedIds = new Set(skipped.map((rule) => rule.id))
  const batch = await runBatchedKpis(batched, config.id)

  // Walk the rules in their original order (the snapshot's finding order is
  // part of what it reported before), skipping only what the partition gated
  // out; everything not in the batch runs on its own statement.
  for (const rule of active) {
    if (!rule.sql || skippedIds.has(rule.id)) continue
    try {
      const fromBatch = !batch.failed && batchedIds.has(rule.id)
      const { value, affected } = fromBatch
        ? {
            value: batch.values.get(rule.id) ?? null,
            affected: batch.affected.get(rule.id) ?? [],
          }
        : await runRuleQuery(
            rule.sql,
            rule.valueKey,
            config.id,
            rule.clickhouseSettings,
            rule.affectedKey
          )
      // Unknown (NULL / non-numeric) is not a finding.
      if (value === null) continue
      const thresholds = {
        ...rule.defaults,
        ...(thresholdOverrides[rule.id] ?? {}),
      }
      const severity = classifyValue(value, thresholds)
      if (severity === 'ok') continue

      findings.push({
        hostId: config.id,
        hostName: name,
        ruleId: rule.id,
        title: rule.title,
        severity,
        value,
        label: ruleLabel(rule, value, affected),
        affected,
      })
    } catch {
      // Skip — a failing check shouldn't hide the rest of the snapshot.
    }
  }

  return findings
}

/**
 * Compute currently-firing conditions across every configured host, without
 * touching dedup state, webhooks, or the alert-history audit log. Errors on a
 * single host/rule are caught and skipped (mirroring the sweep's per-rule
 * try/catch) rather than failing the whole snapshot.
 *
 * Hosts run with the sweep's bounded concurrency (`HOST_SWEEP_CONCURRENCY`),
 * and the results are concatenated in host order, so the snapshot reads the
 * same as it did when the loop was serial.
 *
 * #3682: the `optional`/`tableCheck` gate reads the shared capability cache
 * rather than re-running this module's own copy of the `system.tables` probe,
 * so the Active Alerts panel and the cron sweep can no longer both ask the same
 * server the same question on the same tick.
 */
export async function getCurrentFindings(options?: {
  hostId?: number
}): Promise<CurrentFinding[]> {
  const enabledRules = getServerEnabledRules()
  // Same level the sweep resolves, so the snapshot and the sweep agree (#4445).
  const ruleCtx = {
    logAlertLevel: (await resolveLogAlertLevel('')).level,
  }
  const rules = ruleRegistry
    .getAll()
    .filter((rule) => isRuleEnabled(rule, enabledRules))
    .map((rule) => bindRule(rule, ruleCtx))
  const thresholdOverrides = await resolveThresholdOverrides(
    rules.map((r) => r.id)
  )
  const configs = getClickHouseConfigs().filter(
    (config) => options?.hostId === undefined || config.id === options.hostId
  )

  const outcomes = await mapWithPool(
    configs,
    HOST_SWEEP_CONCURRENCY,
    async (config) => {
      try {
        return await findHostFindings(config, rules, thresholdOverrides)
      } catch {
        // One unreachable host must not blank the whole panel.
        return []
      }
    }
  )

  return outcomes.flatMap((outcome) =>
    outcome.kind === 'done' ? outcome.value : []
  )
}
