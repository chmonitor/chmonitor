/**
 * Characterization of the sweep master switch (`alertingEnabled`).
 *
 * `resolveSweepContext()` arms dispatch when ANY destination exists: an
 * env-configured channel (`isAnyAlertChannelEnabled()`) OR a destination the
 * env readers cannot see -- an enabled alert route, a custom webhook target,
 * an instance-scoped webhook subscription (plan 174). Without that, a
 * deployment whose only destination is D1-backed stays in dry run: no dedup
 * decision, no `alert.fired`/`alert.resolved` bus event, no delivery.
 *
 * `HEALTH_ALERT_ENABLED=false` is the kill switch and still wins over every
 * destination.
 */

import { installHealthPlatformMock } from '../__tests__/platform-mock'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'

/** A pre-configured `alert_routes` row, as `listRoutes` reads it. */
const ROUTE_ROW = {
  id: 'route-1',
  owner_id: '',
  match_rule: '*',
  match_host: '*',
  channel_url: 'https://hooks.slack.com/services/ROUTE/CHANNEL/AAA',
  enabled: 1,
  created_at: 0,
  provider: 'webhook',
  service_name: null,
  routing_key: null,
  telegram_bot_token: null,
  telegram_chat_id: null,
  ntfy_url: null,
  ntfy_token: null,
  pushover_token: null,
  pushover_user: null,
  matrix_homeserver_url: null,
  matrix_access_token: null,
  matrix_room_id: null,
  slack_channel_id: null,
  min_severity: null,
}

let routeRows: unknown[] = []

interface FakeStatement {
  bind(...args: unknown[]): FakeStatement
  all<T>(): Promise<{ results: T[] }>
  run(): Promise<{ meta: { changes: number } }>
}

const fakeD1 = {
  prepare(sql: string): FakeStatement {
    const statement: FakeStatement = {
      bind: () => statement,
      async all<T>() {
        const results = /FROM alert_routes/i.test(sql) ? routeRows : []
        return { results: results as T[] }
      },
      async run() {
        return { meta: { changes: 0 } }
      },
    }
    return statement
  },
}
installHealthPlatformMock(() => fakeD1)

const { resolveSweepContext } = await import('./resolve-config')

const savedEnv = new Map<string, string | undefined>()
beforeEach(() => {
  routeRows = []
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('HEALTH_ALERT_')) {
      savedEnv.set(key, process.env[key])
      delete process.env[key]
    }
  }
})
afterEach(() => {
  for (const [key, value] of savedEnv) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  savedEnv.clear()
  routeRows = []
})

describe('resolveSweepContext master switch', () => {
  test('a D1 alert route alone enables alerting', async () => {
    routeRows = [ROUTE_ROW]

    const ctx = await resolveSweepContext()

    // The route is resolved into the context the dispatcher fans out to ...
    expect(ctx.routes.map((r) => r.id)).toContain('route-1')
    // ... so it arms the master switch even with no env channel configured.
    expect(ctx.alertingEnabled).toBe(true)
  })

  test('an explicit HEALTH_ALERT_ENABLED=false kills a D1 route', async () => {
    process.env.HEALTH_ALERT_ENABLED = 'false'
    routeRows = [ROUTE_ROW]

    const ctx = await resolveSweepContext()

    expect(ctx.routes.map((r) => r.id)).toContain('route-1')
    expect(ctx.alertingEnabled).toBe(false)
  })

  test('no destination at all stays dry-run', async () => {
    const ctx = await resolveSweepContext()

    expect(ctx.alertingEnabled).toBe(false)
  })
})
