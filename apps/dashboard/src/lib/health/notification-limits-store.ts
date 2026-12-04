/**
 * Saved notification limits (#4444), stored like the digest settings: one
 * reserved row in `alert_channel_config` with the values in `target_json`.
 * Reads are best-effort (no database or a read error means "nothing saved");
 * a failed write returns `null`.
 */

import {
  type NotificationLimits,
  notificationLimitsSchema,
} from './notification-limits'
import { getHealthDb } from './resolve-store'
import { ErrorLogger } from '@chm/logger'

const COMPONENT = 'notification-limits'
const warn = (msg: string) =>
  ErrorLogger.logWarning(`[notification-limits] ${msg}`, {
    component: COMPONENT,
  })

const TABLE = 'alert_channel_config'
/** Reserved, non-public `channel` value that holds the limits row. */
const LIMITS_KEY = '__notification_limits__'

function parseStored(targetJson: string | null): NotificationLimits | null {
  if (!targetJson) return null
  try {
    const parsed = notificationLimitsSchema.safeParse(JSON.parse(targetJson))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export async function getNotificationLimits(
  ownerId: string
): Promise<NotificationLimits | null> {
  try {
    const db = getHealthDb()
    if (!db) return null
    const result = await db
      .prepare(
        `SELECT target_json FROM ${TABLE} WHERE owner_id = ?1 AND channel = ?2 LIMIT 1`
      )
      .bind(ownerId, LIMITS_KEY)
      .all<{ target_json: string | null }>()
    return parseStored((result.results ?? [])[0]?.target_json ?? null)
  } catch (err) {
    warn(`failed to read limits for owner ${ownerId}: ${err}`)
    return null
  }
}

export async function setNotificationLimits(
  ownerId: string,
  limits: NotificationLimits
): Promise<NotificationLimits | null> {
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
      .bind(ownerId, LIMITS_KEY, JSON.stringify(limits), Date.now())
      .run()
    return limits
  } catch (err) {
    warn(`failed to save limits for owner ${ownerId}: ${err}`)
    return null
  }
}
