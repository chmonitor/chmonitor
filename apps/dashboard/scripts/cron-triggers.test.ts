/**
 * Cron triggers — guards the dashboard's trigger-free contract.
 *
 * The dashboard declares NO Cloudflare cron schedules. Its cron HTTP routes
 * are secret-gated GETs, and the schedule is driven by the chmonitor-hooks
 * worker: one 15-minute tick forwards every dashboard job
 * (apps/cloud-hooks/src/dash-cron.ts). That keeps the account within the
 * Workers Free 5-crons-per-account cap.
 *
 * Two ways that goes wrong silently, both pinned here:
 *  1. Someone re-adds a `[triggers] crons` array to wrangler.toml. The deploy
 *     then attempts a schedules PUT again, which fails over the cap after a
 *     successful script upload and exits the deploy 1 (see PRs #2866 / #2868).
 *  2. Someone "cleans up" the strip guard in patch-wrangler-env.ts. Same
 *     failure: the generated triggers key would reach the schedules API.
 *
 * Mirrors apps/cloud-hooks/src/cron.test.ts, which pins the other side (that
 * worker declares exactly the one 15-minute trigger).
 *
 * Re-enable path: the account must have cron budget again, THEN remove the
 * `delete generated.triggers` line (restoring the preview-only guard), re-add
 * the triggers to wrangler.toml, and update this test. See
 * docs/knowledge/deployment.md § Cron triggers.
 */

import wranglerToml from '../wrangler.toml' with { type: 'toml' }
import { describe, expect, test } from 'bun:test'

const toml = wranglerToml as {
  triggers?: { crons?: string[] }
  env?: { preview?: { triggers?: unknown } }
}

describe('dashboard cron triggers (none — see #2900)', () => {
  test('wrangler.toml declares no crons', () => {
    // The schedule lives on the chmonitor-hooks worker (a single `*/15` tick
    // that forwards the dashboard jobs). A triggers array here would make the
    // deploy issue a schedules PUT again.
    expect(toml.triggers?.crons).toBeUndefined()
  })

  test('preview env declares no triggers', () => {
    // Preview never had schedules; the cron HTTP routes work with CRON_SECRET.
    expect(toml.env?.preview?.triggers).toBeUndefined()
  })

  test('the deploy strips the triggers key — no schedules PUT', async () => {
    // Now a no-op guard (wrangler.toml has no triggers to strip), but it is
    // what keeps a re-added triggers array from reaching the schedules API.
    // Pinned on the source of scripts/patch-wrangler-env.ts rather than its
    // output: producing the output requires a full vite build and would
    // overwrite dist/server/wrangler.json. Both fail on the same event —
    // the strip guard being removed.
    const script = await Bun.file(
      new URL('./patch-wrangler-env.ts', import.meta.url)
    ).text()
    expect(script).toMatch(/^\s*delete generated\.triggers\s*$/m)
  })
})
