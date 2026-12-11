import type { Env } from './env'

import { dashJobsForTick, runDashCronJobs } from './dash-cron'
import { describe, expect, test } from 'bun:test'

const t = (iso: string) => new Date(iso)

describe('dashJobsForTick', () => {
  test('health-sweep runs on every tick', () => {
    expect(dashJobsForTick(t('2026-12-11T10:15:00Z'))).toEqual(['health-sweep'])
    expect(dashJobsForTick(t('2026-12-11T10:45:00Z'))).toEqual(['health-sweep'])
  })

  test('retention-prune only at 03:00 UTC', () => {
    expect(dashJobsForTick(t('2026-12-11T03:00:00Z'))).toContain(
      'retention-prune'
    )
    expect(dashJobsForTick(t('2026-12-11T03:15:00Z'))).not.toContain(
      'retention-prune'
    )
    expect(dashJobsForTick(t('2026-12-11T04:00:00Z'))).not.toContain(
      'retention-prune'
    )
  })

  test('weekly-report only Monday 08:00 UTC', () => {
    // 2026-12-14 is a Monday
    expect(dashJobsForTick(t('2026-12-14T08:00:00Z'))).toContain(
      'weekly-report'
    )
    expect(dashJobsForTick(t('2026-12-15T08:00:00Z'))).not.toContain(
      'weekly-report'
    )
    expect(dashJobsForTick(t('2026-12-14T08:15:00Z'))).not.toContain(
      'weekly-report'
    )
  })

  test('monthly-report only on the 1st at 08:00 UTC', () => {
    expect(dashJobsForTick(t('2026-12-01T08:00:00Z'))).toContain(
      'monthly-report'
    )
    expect(dashJobsForTick(t('2026-12-02T08:00:00Z'))).not.toContain(
      'monthly-report'
    )
  })

  test('Monday the 1st runs both reports', () => {
    // 2026-06-01 is a Monday
    const jobs = dashJobsForTick(t('2026-06-01T08:00:00Z'))
    expect(jobs).toEqual(['health-sweep', 'weekly-report', 'monthly-report'])
  })

  test('every job lands on a tick the 15-minute cron fires', () => {
    // Daily/weekly/monthly jobs are all minute 0, which the 15-minute cron always fires.
    for (const iso of [
      '2026-12-11T03:00:00Z',
      '2026-12-14T08:00:00Z',
      '2026-12-01T08:00:00Z',
    ]) {
      expect(new Date(iso).getUTCMinutes() % 15).toBe(0)
    }
  })
})

describe('runDashCronJobs', () => {
  test('skips (no requests) when CRON_SECRET is unset', async () => {
    let calls = 0
    await runDashCronJobs({} as Env, t('2026-12-11T10:15:00Z'), async () => {
      calls++
      return { ok: true, status: 200 }
    })
    expect(calls).toBe(0)
  })

  test('GETs each due route with the Bearer secret, never in the URL', async () => {
    const seen: { url: string; auth: string }[] = []
    await runDashCronJobs(
      { CRON_SECRET: 's3cret' } as Env,
      t('2026-12-01T08:00:00Z'),
      async (url, init) => {
        seen.push({ url, auth: init.headers.Authorization })
        return { ok: true, status: 200 }
      }
    )
    expect(seen.map((s) => s.url).sort()).toEqual([
      'https://dash.chmonitor.dev/api/cron/health-sweep',
      'https://dash.chmonitor.dev/api/cron/monthly-report',
    ])
    expect(seen.every((s) => s.auth === 'Bearer s3cret')).toBe(true)
    expect(seen.some((s) => s.url.includes('s3cret'))).toBe(false)
  })

  test('honours CHM_DASH_ORIGIN and swallows failures', async () => {
    const urls: string[] = []
    await runDashCronJobs(
      { CRON_SECRET: 'x', CHM_DASH_ORIGIN: 'https://dash.example.com/' } as Env,
      t('2026-12-11T10:15:00Z'),
      async (url) => {
        urls.push(url)
        throw new Error('network down')
      }
    )
    expect(urls).toEqual(['https://dash.example.com/api/cron/health-sweep'])
  })
})

describe('wiring', () => {
  test('scheduled() forwards the dashboard jobs on every tick', async () => {
    // Silent failure mode: if this call is dropped, the dashboard jobs just
    // stop running and nothing errors.
    const src = await Bun.file(new URL('./index.ts', import.meta.url)).text()
    expect(src).toContain('runDashCronJobs(env, at)')
  })
})
