/**
 * The minimum server-log level that raises an alert (#4445).
 *
 * `system.text_log.level` is an `Enum8` (Fatal = 1, Critical = 2, Error = 3,
 * Warning = 4, Notice = 5, ...). The rule matches the chosen level and every
 * more severe one by NAME with an `IN (...)` list, not by comparing enum
 * numbers, so the SQL does not depend on the numeric values or on the
 * analyzer setting. The names come from the fixed list below, never from user
 * text, so the list is safe to inline.
 *
 * Precedence: saved value (D1) > `alerts.yaml` `logAlerts.minLevel` > env
 * `HEALTH_LOG_ALERT_MIN_LEVEL` > Fatal.
 * This file is pure and holds no state, so the built-in rule list can use it
 * on the client and in docs generation. The saved value is resolved per sweep by
 * the store and passed to the rule as an input.
 */

/** Most severe first: a level alerts on itself and everything above it. */
export const LOG_ALERT_LEVELS = [
  'Fatal',
  'Critical',
  'Error',
  'Warning',
] as const

export type LogAlertLevel = (typeof LOG_ALERT_LEVELS)[number]

/** Today's behaviour: only Fatal entries alert. */
export const DEFAULT_LOG_ALERT_LEVEL: LogAlertLevel = 'Fatal'

export const LOG_ALERT_LEVEL_ENV = 'HEALTH_LOG_ALERT_MIN_LEVEL'

/** Case-insensitive parse; `null` for anything that is not a known level. */
export function parseLogAlertLevel(raw: unknown): LogAlertLevel | null {
  if (typeof raw !== 'string') return null
  const wanted = raw.trim().toLowerCase()
  return LOG_ALERT_LEVELS.find((l) => l.toLowerCase() === wanted) ?? null
}

/** The level set by env, or `null` when unset or not a known level. */
export function getEnvLogAlertLevel(): LogAlertLevel | null {
  if (typeof process === 'undefined') return null
  return parseLogAlertLevel(process.env.HEALTH_LOG_ALERT_MIN_LEVEL)
}

/** Levels that count for `level`: itself and every more severe one. */
export function logAlertLevelsAtOrAbove(
  level: LogAlertLevel
): readonly LogAlertLevel[] {
  return LOG_ALERT_LEVELS.slice(0, LOG_ALERT_LEVELS.indexOf(level) + 1)
}

/** Rule SQL: log rows in the last hour at or above `level`. */
export function buildLogEntriesSql(level: LogAlertLevel): string {
  const names = logAlertLevelsAtOrAbove(level)
    .map((l) => `'${l}'`)
    .join(', ')
  return `SELECT count() AS log_count
FROM system.text_log
WHERE level IN (${names})
  AND event_time >= now() - INTERVAL 1 HOUR`
}
