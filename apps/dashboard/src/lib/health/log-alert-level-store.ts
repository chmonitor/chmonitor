/**
 * Log alert level setting — server-persisted minimum `system.text_log` level
 * that raises the `fatal-log-entries` alert (#4445).
 *
 * Stored like the digest settings: one reserved row in `alert_channel_config`
 * under `channel = '__log_alert_level__'` (never in `ALERT_CONFIG_CHANNELS`),
 * with the level in `target_json`. No migration is needed. All access is
 * best-effort: no D1 binding (the self-hosted default) or any D1 error
 * resolves to `null`, never throws, and `alerts.yaml` or env then applies.
 */

import type { LogAlertLevel } from '../alerting/log-alert-level'
import type { HealthSqlDb } from './sql-db'

import {
  DEFAULT_LOG_ALERT_LEVEL,
  getEnvLogAlertLevel,
  parseLogAlertLevel,
} from '../alerting/log-alert-level'
import { readDeclaredLogAlerts } from './declarative/log-alerts'
import { getHealthDb } from './resolve-store'
import { ErrorLogger } from '@chm/logger'

const COMPONENT = 'log-alert-level'
const warn = (msg: string) =>
  ErrorLogger.logWarning(`[log-alert-level] ${msg}`, { component: COMPONENT })

const TABLE = 'alert_channel_config'
/** Reserved, non-public `channel` value that holds the level row. */
const LEVEL_KEY = '__log_alert_level__'

export type LogAlertLevelSource = 'd1' | 'file' | 'env' | 'default'

export interface EffectiveLogAlertLevel {
  level: LogAlertLevel
  source: LogAlertLevelSource
}

interface D1LevelRow {
  target_json: string | null
}

function getDb(): HealthSqlDb | null {
  return getHealthDb()
}

function parseLevel(targetJson: string | null): LogAlertLevel | null {
  if (!targetJson) return null
  try {
    return parseLogAlertLevel(
      (JSON.parse(targetJson) as { level?: unknown })?.level
    )
  } catch {
    return null
  }
}

/** The saved level, or `null` when no row exists (or D1 is unavailable). */
export async function getLogAlertLevel(
  ownerId: string
): Promise<LogAlertLevel | null> {
  try {
    const db = getDb()
    if (!db) return null
    const result = await db
      .prepare(
        `SELECT target_json FROM ${TABLE} WHERE owner_id = ?1 AND channel = ?2 LIMIT 1`
      )
      .bind(ownerId, LEVEL_KEY)
      .all<D1LevelRow>()
    const row = (result.results ?? [])[0]
    return row ? parseLevel(row.target_json) : null
  } catch (err) {
    warn(`failed to read log alert level for owner ${ownerId}: ${err}`)
    return null
  }
}

/** Upsert the level. Returns it on success, `null` on any failure. */
export async function setLogAlertLevel(
  ownerId: string,
  level: LogAlertLevel
): Promise<LogAlertLevel | null> {
  try {
    const db = getDb()
    if (!db) return null
    await db
      .prepare(
        `INSERT INTO ${TABLE} (owner_id, channel, enabled, min_severity, target_json, secret, updated_at)
         VALUES (?1, ?2, 1, NULL, ?3, NULL, ?4)
         ON CONFLICT(owner_id, channel) DO UPDATE SET
           enabled = excluded.enabled,
           target_json = excluded.target_json,
           updated_at = excluded.updated_at`
      )
      .bind(ownerId, LEVEL_KEY, JSON.stringify({ level }), Date.now())
      .run()
    return level
  } catch (err) {
    warn(`failed to save log alert level for owner ${ownerId}: ${err}`)
    return null
  }
}

/** The effective level and where it came from: saved > file > env > default. */
export async function resolveLogAlertLevel(
  ownerId = ''
): Promise<EffectiveLogAlertLevel> {
  const saved = await getLogAlertLevel(ownerId)
  if (saved) return { level: saved, source: 'd1' }
  const declared = (await readDeclaredLogAlerts()).minLevel
  if (declared) return { level: declared, source: 'file' }
  const env = getEnvLogAlertLevel()
  if (env) return { level: env, source: 'env' }
  return { level: DEFAULT_LOG_ALERT_LEVEL, source: 'default' }
}
