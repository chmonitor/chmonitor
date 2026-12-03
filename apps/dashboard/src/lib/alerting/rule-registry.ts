/**
 * Pluggable Alert Rule Registry
 *
 * Central registry for alert rules. Rules can be registered at startup (built-in)
 * or dynamically (plugins). The server sweep and client health hooks both iterate
 * getAll() to evaluate all registered rules.
 *
 * Design goals:
 * - Pure: classifyValue() has no side effects
 * - Pluggable: any code can call ruleRegistry.register(rule)
 * - Dedup-safe: rules have stable IDs; the dispatch layer handles incident dedup
 */

import type { LogAlertLevel } from './log-alert-level'

export type AlertRuleSeverity = 'ok' | 'warning' | 'critical'

/**
 * Taxonomy of alert rule types.
 * Drives grouping in the notification center and log filtering.
 */
export type AlertRuleType =
  | 'readonly-replicas'
  | 'replication-lag'
  | 'failed-mutations'
  | 'stuck-merges'
  | 'disk-usage'
  | 'disk-time-to-full'
  | 'query-timeout'
  | 'concurrent-queries'
  | 'failed-backups'
  | 'keeper-unavailable'
  | 'mv-refresh-failures'
  | 'dictionary-failures'
  | 'slow-query-regression'
  | 'parts-pressure'
  | 'ttl-partition-health'
  | 'replication-queue-stuck'
  | 'replica-session-expired'
  | 'distribution-queue'
  | 'delayed-inserts'
  | 'rejected-inserts'
  | 'memory-pressure'
  | 'broken-detached-parts'
  | 'detached-parts-review'
  | 'long-running-queries'
  | 'heavy-query-memory'
  | 'custom'

/**
 * Kind of a remediation action declared on a rule.
 * - `runbook`: a link to operator documentation — never executed, just rendered.
 * - `diagnostic`: a READ-ONLY SQL query an operator can run on demand to pull
 *   extra context. Never DDL, never a mutation — see `assertReadOnlyAction`.
 */
export type RemediationActionKind = 'runbook' | 'diagnostic'

/**
 * A labeled remediation affordance a rule can declare. Rendered by adapters
 * (e.g. Slack buttons/links) and, for `diagnostic` actions, executable via
 * `POST /api/v1/health/actions` — which re-validates the SQL server-side
 * before running it. This is affordance, not automation: nothing here is ever
 * auto-executed, and diagnostics are read-only by construction.
 */
export interface RemediationAction {
  /** Stable, unique within the rule (e.g. 'top-mutations'). */
  id: string
  /** Button/link text. */
  label: string
  kind: RemediationActionKind
  /** Required when `kind === 'runbook'`. */
  url?: string
  /** Required when `kind === 'diagnostic'`. MUST be a read-only SELECT/SHOW/EXPLAIN/DESCRIBE. */
  sql?: string
  description?: string
}

/**
 * Per-sweep inputs a rule can depend on. The sweep resolves them once per tick
 * (from env, D1 and so on) and passes them in; nothing here is module state.
 */
export interface RuleContext {
  /** Minimum `system.text_log` level the log entries rule alerts on. */
  logAlertLevel: LogAlertLevel
}

export interface AlertRuleDef {
  /** Stable unique identifier (used for threshold lookup and dedup). */
  id: string
  type: AlertRuleType
  title: string
  description: string
  /** SQL to evaluate on the server. Must return a single row with `valueKey`. */
  sql?: string
  /**
   * Per-request ClickHouse settings sent with `sql` (e.g. `max_execution_time`).
   * `readonly` is always forced on top. A rule that sets this runs on its own
   * statement, never inside the batched sweep, so the settings are not lost.
   */
  clickhouseSettings?: Readonly<Record<string, string | number>>
  /** Column name to read the numeric value from the SQL result row. */
  valueKey: string
  /**
   * Column holding up to {@link MAX_AFFECTED_NAMES} names of what the count
   * counts (`Array(String)`), e.g. `groupArray(5)(concat(database, '.', table))`.
   * Each name stands for one counted item, so the rest is `value - names`.
   */
  affectedKey?: string
  /**
   * The `affectedKey` names are the top items ranked by `value` (e.g. the
   * longest running queries), not the items `value` counts, so the label
   * adds no "and N more".
   */
  affectedRanked?: boolean
  /** Default thresholds. Overridable via thresholds-storage. */
  defaults: { warning: number; critical: number }
  /** Human-readable label for the triggered value. */
  formatLabel?: (value: number | null) => string
  /**
   * Whether the rule runs without an explicit opt-in. Absent means `true`, so
   * every rule written before this field existed is unchanged. A rule with
   * `defaultEnabled: false` is skipped by the sweep and the current-findings
   * snapshot unless an operator names it in `HEALTH_ALERT_ENABLE_RULES`; the
   * single decision lives in `isRuleEnabled` (`lib/health/sweep/suppression`).
   */
  defaultEnabled?: boolean
  /**
   * A monitoring signal, not a page: the rule is evaluated, shown on /health
   * and fed to compound rules, but never delivered to a channel. Delivery is
   * dropped at the same decision point as a muted rule, so the dispatcher
   * keeps no firing state for it either.
   */
  signalOnly?: boolean
  /** When true, skip this rule if the required table is missing. */
  optional?: boolean
  /** Table to check before running the SQL (e.g. 'system.backup_log'). */
  tableCheck?: string
  /**
   * Skip this rule on a host with no `Replicated*` / `Shared*MergeTree` table.
   * There the queue cannot exist, so an empty result is "not applicable", not
   * "ok" (#4044).
   */
  requiresReplication?: boolean
  /**
   * Labeled runbook links / read-only diagnostic actions surfaced by
   * notification adapters (e.g. Slack buttons) to cut MTTR. NEVER a
   * destructive/DDL action — see `assertReadOnlyAction`.
   */
  remediationActions?: RemediationAction[]
  /**
   * Optional custom classifier, overriding the default `classifyValue`
   * (higher-is-worse) comparison. Used by the custom alert rule builder
   * (plan 32) to support "lower = worse" operators (`<` / `<=`) without
   * changing the shared `classifyValue` semantics other rules rely on.
   */
  classify?: (
    value: number | null,
    thresholds: AlertRuleThresholds
  ) => AlertRuleSeverity
  /**
   * For a rule whose SQL or text depends on a setting: returns the rule for
   * that context. Static consumers (docs, listings, UI) use the rule as
   * declared, which carries the default setting.
   */
  bind?: (ctx: RuleContext) => AlertRuleDef
}

/** The rule for `ctx`: its `bind` result, or the rule itself when it has none. */
export function bindRule(rule: AlertRuleDef, ctx: RuleContext): AlertRuleDef {
  return rule.bind ? rule.bind(ctx) : rule
}

/**
 * SQL keywords that make a `diagnostic` remediation action unsafe to expose as
 * a one-click affordance. Matches the DDL/DML/mutation/SYSTEM surface that
 * must never be auto-runnable from an alert.
 *
 * `SYSTEM` uses a negative lookahead for a following `.` so a legitimate
 * `system.<table>` reference (e.g. `FROM system.mutations`, the overwhelming
 * majority of diagnostic queries) does not false-positive as the `SYSTEM
 * RELOAD ...` DDL-adjacent statement.
 */
const DESTRUCTIVE_SQL_PATTERN =
  /\b(ALTER|DROP|DELETE|INSERT|UPDATE|TRUNCATE|OPTIMIZE|ATTACH|DETACH|CREATE|RENAME|GRANT|REVOKE|SYSTEM(?!\s*\.))\b/i

/** Allowed leading statement keywords for a read-only diagnostic query. */
const READ_ONLY_LEADING_PATTERN = /^\s*(SELECT|SHOW|EXPLAIN|DESCRIBE)\b/i

/**
 * Validate that a `diagnostic` remediation action's SQL is read-only.
 *
 * Pure, no side effects. Runs at BOTH rule-declaration time (unit tests over
 * every built-in rule) and request time (the `/api/v1/health/actions`
 * endpoint, defense in depth) — see plans/33-remediation-action-links.md.
 * `runbook` actions always pass (nothing to execute).
 */
export function assertReadOnlyAction(action: RemediationAction): void {
  if (action.kind !== 'diagnostic') return

  const sql = action.sql?.trim()
  if (!sql) {
    throw new Error(
      `Remediation action "${action.id}": diagnostic actions require "sql"`
    )
  }
  if (!READ_ONLY_LEADING_PATTERN.test(sql)) {
    throw new Error(
      `Remediation action "${action.id}": diagnostic SQL must start with SELECT/SHOW/EXPLAIN/DESCRIBE`
    )
  }
  if (DESTRUCTIVE_SQL_PATTERN.test(sql)) {
    throw new Error(
      `Remediation action "${action.id}": diagnostic SQL must not contain DDL/mutation/SYSTEM statements`
    )
  }
}

/** Names a count-only rule lists in its label; the SQL caps its array to this. */
export const MAX_AFFECTED_NAMES = 5
const MAX_AFFECTED_NAME_LENGTH = 80

/** Read a ClickHouse `Array(String)` cell into at most 5 short, single-line names. */
export function parseAffectedNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((n): n is string => typeof n === 'string' && n.trim() !== '')
    .slice(0, MAX_AFFECTED_NAMES)
    .map((n) => {
      const flat = n.replace(/\s+/g, ' ').trim()
      return flat.length > MAX_AFFECTED_NAME_LENGTH
        ? `${flat.slice(0, MAX_AFFECTED_NAME_LENGTH - 1)}…`
        : flat
    })
}

/**
 * A rule's finding label: its own `formatLabel`, then the affected names and
 * "and N more" when the count is larger than the list,
 * e.g. `"7 stuck merges: db.a p1, db.b p2 and 5 more"`.
 */
export function ruleLabel(
  rule: Pick<AlertRuleDef, 'formatLabel' | 'affectedRanked'>,
  value: number | null,
  affected: readonly string[] = []
): string {
  const base = rule.formatLabel ? rule.formatLabel(value) : String(value)
  if (affected.length === 0) return base
  const more = rule.affectedRanked
    ? 0
    : Math.max(0, (value ?? 0) - affected.length)
  return `${base}: ${affected.join(', ')}${more > 0 ? ` and ${more.toLocaleString()} more` : ''}`
}

export interface AlertRuleThresholds {
  warning: number
  critical: number
}

/**
 * Classify a numeric value against warning/critical thresholds.
 *
 * Pure function — no side effects, no imports, fully unit-testable.
 * Matches the severity logic in server-sweep.ts and health-status.ts.
 */
export function classifyValue(
  value: number | null,
  thresholds: AlertRuleThresholds
): AlertRuleSeverity {
  if (value === null || !Number.isFinite(value)) return 'ok'
  if (value >= thresholds.critical) return 'critical'
  if (value >= thresholds.warning) return 'warning'
  return 'ok'
}

/**
 * Pluggable alert rule registry.
 *
 * Built-in rules are registered via `registerBuiltinRules()`.
 * Downstream plugins call `ruleRegistry.register(rule)` to extend.
 */
export class AlertRuleRegistry {
  private readonly rules = new Map<string, AlertRuleDef>()

  register(rule: AlertRuleDef): void {
    this.rules.set(rule.id, rule)
  }

  unregister(id: string): void {
    this.rules.delete(id)
  }

  get(id: string): AlertRuleDef | undefined {
    return this.rules.get(id)
  }

  getAll(): AlertRuleDef[] {
    return [...this.rules.values()]
  }

  has(id: string): boolean {
    return this.rules.has(id)
  }

  size(): number {
    return this.rules.size
  }
}

/** Global singleton. Built-in rules are registered in builtin-rules.ts. */
export const ruleRegistry = new AlertRuleRegistry()
