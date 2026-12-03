/**
 * Two sweeps with different saved log alert levels build different rule SQL,
 * and an earlier sweep's rules do not change when a later one resolves. The
 * level is an input resolved per tick, not state shared across sweeps (Worker
 * isolates are reused across requests).
 */

import { installHealthPlatformMock } from '../__tests__/platform-mock'
import { afterEach, describe, expect, test } from 'bun:test'

let savedLevel: string | null = null
const fakeD1 = {
  prepare(sql: string) {
    return {
      bind(...args: unknown[]) {
        return {
          async all<T>() {
            const wantsLevel =
              /alert_channel_config/i.test(sql) &&
              args.includes('__log_alert_level__')
            const results =
              wantsLevel && savedLevel
                ? [{ target_json: JSON.stringify({ level: savedLevel }) }]
                : []
            return { results: results as unknown as T[] }
          },
          async run() {
            return { meta: { changes: 0 } }
          },
        }
      },
    }
  },
}
installHealthPlatformMock(() => fakeD1)

const { registerBuiltinRules } = await import('@/lib/alerting/builtin-rules')
const { resolveSweepContext } = await import('./resolve-config')

registerBuiltinRules()

const logSql = (ctx: Awaited<ReturnType<typeof resolveSweepContext>>) =>
  ctx.rules.find((r) => r.id === 'fatal-log-entries')?.sql ?? ''

afterEach(() => {
  savedLevel = null
  delete process.env.HEALTH_LOG_ALERT_MIN_LEVEL
})

describe('resolveSweepContext log alert level', () => {
  test('each sweep uses the level saved when it started', async () => {
    savedLevel = 'Error'
    const first = await resolveSweepContext()
    savedLevel = 'Warning'
    const second = await resolveSweepContext()
    savedLevel = null
    const third = await resolveSweepContext()

    expect(logSql(first)).toContain("level IN ('Fatal', 'Critical', 'Error')")
    expect(logSql(first)).not.toContain("'Warning'")
    expect(logSql(second)).toContain("'Warning'")
    expect(logSql(third)).toContain("level IN ('Fatal')")
    // The earlier contexts are unchanged by the later sweeps.
    expect(logSql(first)).not.toContain("'Warning'")
  })

  test('env applies without a saved row; a saved row wins over env', async () => {
    process.env.HEALTH_LOG_ALERT_MIN_LEVEL = 'Critical'
    expect(logSql(await resolveSweepContext())).toContain(
      "level IN ('Fatal', 'Critical')"
    )
    savedLevel = 'Warning'
    expect(logSql(await resolveSweepContext())).toContain("'Warning'")
  })
})
