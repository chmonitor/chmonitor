/**
 * Dashboard cron dispatch — one timer for every chmonitor job.
 *
 * The dashboard's own `[triggers] crons` are INERT and cannot work on their
 * own: its jobs are secret-gated GET routes (`/api/cron/*`, `Authorization:
 * Bearer <CRON_SECRET>`) and a Cloudflare scheduled event carries no secret.
 * This Worker already owns the account's single every-15-minutes timer (see
 * OPS_SWEEP_CRON in index.ts), so it forwards the dashboard jobs from that
 * tick, picking them off `event.scheduledTime` exactly like the daily/weekly
 * reports. That lets the dashboard's four attached crons be detached to free
 * cron budget.
 *
 * Cadence note: health-sweep used to run every 10 minutes; on the shared
 * 15-minute tick it runs every 15. The other three land on minute 0, which the
 * 15-minute timer always fires.
 */

import type { Env } from './env'

import { logError, logInfo } from './log'

export type DashCronJob =
  | 'health-sweep'
  | 'retention-prune'
  | 'weekly-report'
  | 'monthly-report'

export const DEFAULT_DASH_ORIGIN = 'https://dash.chmonitor.dev'

/** Which dashboard jobs are due on this tick (UTC). Order = run order. */
export function dashJobsForTick(at: Date): DashCronJob[] {
  const jobs: DashCronJob[] = ['health-sweep']
  const min = at.getUTCMinutes()
  const hour = at.getUTCHours()
  if (min === 0) {
    if (hour === 3) jobs.push('retention-prune')
    if (hour === 8 && at.getUTCDay() === 1) jobs.push('weekly-report')
    if (hour === 8 && at.getUTCDate() === 1) jobs.push('monthly-report')
  }
  return jobs
}

type FetchLike = (
  input: string,
  init: { method: string; headers: Record<string, string> }
) => Promise<{ ok: boolean; status: number }>

/**
 * Calls each due dashboard cron route. No `CRON_SECRET` → skipped (the routes
 * fail closed with 503 without it anyway). Failures are logged, never thrown,
 * so one bad job cannot stop the ops sweep that runs on the same tick.
 */
export async function runDashCronJobs(
  env: Env,
  at: Date,
  fetchImpl: FetchLike = fetch as unknown as FetchLike
): Promise<void> {
  const secret = env.CRON_SECRET
  if (!secret) {
    logInfo('dash-cron: CRON_SECRET unset, skipping dashboard jobs')
    return
  }
  const origin = (env.CHM_DASH_ORIGIN || DEFAULT_DASH_ORIGIN).replace(
    /\/+$/,
    ''
  )
  await Promise.all(
    dashJobsForTick(at).map(async (job) => {
      try {
        const res = await fetchImpl(`${origin}/api/cron/${job}`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${secret}` },
        })
        if (res.ok) logInfo('dash-cron: ok', { job, status: res.status })
        else logError('dash-cron: job failed', { job, status: res.status })
      } catch (err) {
        logError('dash-cron: request error', err, { job })
      }
    })
  )
}
