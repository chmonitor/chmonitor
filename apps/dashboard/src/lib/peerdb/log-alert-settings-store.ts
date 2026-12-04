/**
 * Saved PeerDB log-alert settings (log level and spike count).
 *
 * Stored like the alert digest setting: one reserved row in
 * `alert_channel_config` under a channel key that is never a delivery channel,
 * with the level and spike count in `target_json`. Access is best-effort for
 * reads (no DB or a read error means "nothing saved", so env and defaults
 * apply); writes report failure by returning `null` / `false`.
 */

import type { HealthSqlDb } from '@/lib/health/sql-db'
import type {
  PeerDBLogAlertSettings,
  ResolvedPeerDBLogAlertSettings,
} from './log-alert-settings'

import {
  parsePeerDBLogAlertLevel,
  peerDBLogAlertSettingsSchema,
  resolvePeerDBLogAlertSettings,
} from './log-alert-settings'
import { ErrorLogger } from '@chm/logger'
import { readDeclaredLogAlerts } from '@/lib/health/declarative/log-alerts'
import { getHealthDb } from '@/lib/health/resolve-store'

const TABLE = 'alert_channel_config'
/** Reserved, non-public `channel` value that holds the settings row. */
export const PEERDB_LOG_ALERTS_KEY = '__peerdb_log_alerts__'

const warn = (msg: string) =>
  ErrorLogger.logWarning(`[peerdb-log-alert-settings] ${msg}`, {
    component: 'peerdb-log-alert-settings',
  })

function parseStored(targetJson: string | null): PeerDBLogAlertSettings | null {
  if (!targetJson) return null
  try {
    const raw = JSON.parse(targetJson) as {
      logLevel?: unknown
      spikeCount?: unknown
    }
    const logLevel = parsePeerDBLogAlertLevel(
      typeof raw.logLevel === 'string' ? raw.logLevel : undefined
    )
    const parsed = peerDBLogAlertSettingsSchema.safeParse({
      logLevel,
      spikeCount: raw.spikeCount,
    })
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

async function readSaved(
  db: HealthSqlDb,
  ownerId: string
): Promise<PeerDBLogAlertSettings | null> {
  const result = await db
    .prepare(
      `SELECT target_json FROM ${TABLE} WHERE owner_id = ?1 AND channel = ?2 LIMIT 1`
    )
    .bind(ownerId, PEERDB_LOG_ALERTS_KEY)
    .all<{ target_json: string | null }>()
  return parseStored((result.results ?? [])[0]?.target_json ?? null)
}

async function resolveEffective(
  saved: PeerDBLogAlertSettings | null
): Promise<ResolvedPeerDBLogAlertSettings> {
  const { peerdbMinLevel } = await readDeclaredLogAlerts()
  return resolvePeerDBLogAlertSettings(saved, process.env, peerdbMinLevel)
}

/**
 * Effective settings: saved value, else `alerts.yaml` (level only), else
 * `PEERDB_LOG_ALERT_LEVEL` / `PEERDB_LOG_PATTERN_SPIKE_COUNT`, else the
 * defaults. Never throws.
 */
export async function getPeerDBLogAlertSettings(
  ownerId: string
): Promise<ResolvedPeerDBLogAlertSettings> {
  let saved: PeerDBLogAlertSettings | null = null
  try {
    const db = getHealthDb()
    if (db) saved = await readSaved(db, ownerId)
  } catch (err) {
    warn(`failed to read settings for owner ${ownerId}: ${err}`)
  }
  return resolveEffective(saved)
}

/** Save the settings. Returns the effective values, or `null` on failure. */
export async function savePeerDBLogAlertSettings(
  ownerId: string,
  settings: PeerDBLogAlertSettings
): Promise<ResolvedPeerDBLogAlertSettings | null> {
  try {
    const db = getHealthDb()
    if (!db) return null
    await db
      .prepare(
        `INSERT INTO ${TABLE} (owner_id, channel, enabled, min_severity, target_json, secret, updated_at)
         VALUES (?1, ?2, 1, NULL, ?3, NULL, ?4)
         ON CONFLICT(owner_id, channel) DO UPDATE SET
           target_json = excluded.target_json,
           updated_at = excluded.updated_at`
      )
      .bind(
        ownerId,
        PEERDB_LOG_ALERTS_KEY,
        JSON.stringify({
          logLevel: settings.logLevel,
          spikeCount: settings.spikeCount,
        }),
        Date.now()
      )
      .run()
    return resolveEffective(settings)
  } catch (err) {
    warn(`failed to save settings for owner ${ownerId}: ${err}`)
    return null
  }
}

/** Drop the saved settings so env and defaults apply again. */
export async function resetPeerDBLogAlertSettings(
  ownerId: string
): Promise<boolean> {
  try {
    const db = getHealthDb()
    if (!db) return false
    await db
      .prepare(`DELETE FROM ${TABLE} WHERE owner_id = ?1 AND channel = ?2`)
      .bind(ownerId, PEERDB_LOG_ALERTS_KEY)
      .run()
    return true
  } catch (err) {
    warn(`failed to reset settings for owner ${ownerId}: ${err}`)
    return false
  }
}
