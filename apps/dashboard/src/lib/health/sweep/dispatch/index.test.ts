/**
 * createDispatcher fan-out characterization (#3808). Real dispatcher, real
 * dedup state; only `globalThis.fetch` is stubbed (restored after each test)
 * so no module mocks leak into other files. ntfy and healthchecks are both
 * inline (non-digest) channels, so each finding hits them directly.
 */

import type { SweepContext } from '../resolve-config'

import { alertStateKey, alertStateStore } from '../../alert-state-store'
import { createDispatcher } from './index'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'

const NTFY_URL = 'https://ntfy.example.test/topic'
const HC_URL = 'https://hc.example.test/ping-uuid'

const realFetch = globalThis.fetch
let calls: string[] = []
let responder: (url: string) => Response
let nextHostId = 910_000
const savedHcEnv = process.env.HEALTH_ALERT_HEALTHCHECKS_URL

beforeEach(() => {
  // The ping URL stands for the operator's env value, which is sent without
  // the send-time host check a saved URL gets.
  process.env.HEALTH_ALERT_HEALTHCHECKS_URL = HC_URL
  calls = []
  responder = () => new Response('ok', { status: 200 })
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    return responder(url)
  }) as typeof fetch
})

afterEach(() => {
  globalThis.fetch = realFetch
  if (savedHcEnv === undefined) delete process.env.HEALTH_ALERT_HEALTHCHECKS_URL
  else process.env.HEALTH_ALERT_HEALTHCHECKS_URL = savedHcEnv
})

function makeCtx(overrides: Partial<SweepContext> = {}): SweepContext {
  return {
    settings: {
      webhookUrl: '',
      webhookEnabled: false,
      healthchecksUrl: '',
      browserNotificationsEnabled: false,
      minSeverity: 'warning',
    },
    routes: [],
    pagerDutyFallbackKey: '',
    channels: {
      webhookUrl: '',
      webhookUrlTrusted: true,
      ntfyTrusted: true,
      healthchecksUrl: HC_URL,
      opsgenie: null,
      email: null,
      telegram: null,
      ntfy: { url: NTFY_URL },
      pushover: null,
      matrix: null,
      twilio: null,
      channelSettings: {},
    },
    channelSettings: {},
    alertingEnabled: true,
    cooldown: { defaultMs: 60_000, bySeverity: {}, byRule: {} },
    repeatMinDelta: { default: null, byRule: {} },
    repeatBackoffMaxMs: null,
    mutedRules: [],
    enabledRules: [],
    notifyRules: [],
    rules: [],
    thresholdOverrides: {} as SweepContext['thresholdOverrides'],
    hysteresis: {
      defaults: { minConsecutiveBreaches: 1, minConsecutiveClears: 1 },
      byRule: {},
    },
    orderedCompoundRules: [],
    configs: [],
    windows: [],
    quietHours: [],
    digestWindowMs: 0,
    acks: [],
    ...overrides,
  }
}

async function fire(
  ctx: SweepContext,
  severity: 'warning' | 'critical' = 'critical'
) {
  const dispatcher = await createDispatcher(ctx)
  // Unique host per call: the dedup store is a process-wide singleton.
  await dispatcher.dispatchFinding({
    hostId: nextHostId++,
    hostName: 'ch-1',
    ruleId: 'fanout-test',
    ruleType: 'threshold',
    ruleTitle: 'Fan-out test',
    severity,
    value: 99,
    label: 'too high',
  })
  await dispatcher.flushDigests()
  await dispatcher.flushBusEvents()
  return dispatcher
}

describe('createDispatcher fan-out', () => {
  test('delivers one finding to every enabled inline channel', async () => {
    const d = await fire(makeCtx())
    expect([...calls].sort()).toEqual([HC_URL, NTFY_URL].sort())
    expect(d.counters.alertsDispatched).toBe(1)
  })

  test('a failing channel does not block the others', async () => {
    responder = (url) =>
      url === NTFY_URL
        ? new Response('boom', { status: 500 })
        : new Response('ok', { status: 200 })
    const d = await fire(makeCtx())
    // ntfy is dispatched first and fails; healthchecks must still be pinged.
    expect(calls).toContain(NTFY_URL)
    expect(calls).toContain(HC_URL)
    expect(d.counters.alertsDispatched).toBe(1)
  })

  test('a channel that throws does not block the others', async () => {
    responder = (url) => {
      if (url === NTFY_URL) throw new Error('network down')
      return new Response('ok', { status: 200 })
    }
    const d = await fire(makeCtx())
    expect(calls).toContain(HC_URL)
    expect(d.counters.alertsDispatched).toBe(1)
  })

  test('when every channel fails nothing is counted as dispatched', async () => {
    responder = () => new Response('boom', { status: 500 })
    const d = await fire(makeCtx())
    expect([...calls].sort()).toEqual([HC_URL, NTFY_URL].sort())
    expect(d.counters.alertsDispatched).toBe(0)
  })

  test('a disabled channel is not called, the enabled one still is', async () => {
    const d = await fire(
      makeCtx({ channelSettings: { ntfy: { enabled: false } } })
    )
    expect(calls).toEqual([HC_URL])
    expect(d.counters.alertsDispatched).toBe(1)
  })

  test('a channel whose floor is above the finding severity is skipped', async () => {
    await fire(
      makeCtx({ channelSettings: { ntfy: { minSeverity: 'critical' } } }),
      'warning'
    )
    expect(calls).toEqual([HC_URL])
  })
})

describe('createDispatcher native matrix', () => {
  const MATRIX = {
    homeserverUrl: 'https://matrix.example.test',
    accessToken: 'syt_tok',
    roomId: '!room:example.test',
  }
  const ROOM_PREFIX =
    'https://matrix.example.test/_matrix/client/v3/rooms/%21room%3Aexample.test/send/m.room.message/'

  test('the env-configured room receives each finding once', async () => {
    const d = await fire(
      makeCtx({
        channels: {
          ...makeCtx().channels,
          healthchecksUrl: '',
          ntfy: null,
          matrix: MATRIX,
        },
      })
    )
    expect(calls).toHaveLength(1)
    expect(calls[0]).toStartWith(ROOM_PREFIX)
    expect(d.counters.alertsDispatched).toBe(1)
  })

  test('a disabled matrix channel sends nothing', async () => {
    await fire(
      makeCtx({
        channels: {
          ...makeCtx().channels,
          healthchecksUrl: '',
          ntfy: null,
          matrix: MATRIX,
        },
        channelSettings: { matrix: { enabled: false } },
      })
    )
    expect(calls).toEqual([])
  })
})
/**
 * Hookshot targets group per sweep (#3869): three findings in one tick must
 * reach the room as ONE post. Drives the real dispatcher with a Helm-style env
 * target, so dropping the wiring from `dispatchFinding` makes this fail.
 */
describe('createDispatcher grouped hookshot target', () => {
  const HOOK_URL = 'https://93.184.216.34/hookshot/room'
  const saved = {
    targets: process.env.HEALTH_ALERT_WEBHOOK_TARGETS,
    url: process.env.CHM_TEST_HOOKSHOT_URL,
  }
  const restore = (key: string, value: string | undefined) => {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }

  beforeEach(() => {
    process.env.HEALTH_ALERT_WEBHOOK_TARGETS = JSON.stringify([
      { name: 'room', format: 'hookshot', urlEnv: 'CHM_TEST_HOOKSHOT_URL' },
    ])
    process.env.CHM_TEST_HOOKSHOT_URL = HOOK_URL
  })

  afterEach(() => {
    restore('HEALTH_ALERT_WEBHOOK_TARGETS', saved.targets)
    restore('CHM_TEST_HOOKSHOT_URL', saved.url)
  })

  test('three findings in one sweep send one post to the target', async () => {
    const ctx = makeCtx({
      channels: { ...makeCtx().channels, healthchecksUrl: '', ntfy: null },
    })
    const dispatcher = await createDispatcher(ctx)
    for (let i = 0; i < 3; i++) {
      await dispatcher.dispatchFinding({
        hostId: nextHostId++,
        hostName: `ch-${i}`,
        ruleId: 'fanout-test',
        ruleType: 'threshold',
        ruleTitle: 'Fan-out test',
        severity: 'critical',
        value: 99,
        label: 'too high',
      })
    }
    expect(calls).toEqual([])
    await dispatcher.flushDigests()
    await dispatcher.flushBusEvents()
    expect(calls).toEqual([HOOK_URL])
    expect(dispatcher.counters.alertsDispatched).toBe(3)
  })
})

describe('createDispatcher storm cap (#4444)', () => {
  async function fireMany(
    ctx: SweepContext,
    n: number,
    severityOf: (i: number) => 'warning' | 'critical' = () => 'warning'
  ) {
    const dispatcher = await createDispatcher(ctx)
    for (let i = 0; i < n; i++) {
      await dispatcher.dispatchFinding({
        hostId: nextHostId++,
        hostName: 'ch-1',
        ruleId: `storm-test-${i}`,
        ruleType: 'threshold',
        ruleTitle: `Storm rule ${i}`,
        severity: severityOf(i),
        value: 99,
        label: 'too high',
      })
    }
    await dispatcher.flushDigests()
    await dispatcher.flushBusEvents()
    return dispatcher
  }
  const ntfyCalls = () => calls.filter((u) => u === NTFY_URL).length

  test('N+1 findings to one destination send N messages plus one summary', async () => {
    const d = await fireMany(makeCtx({ maxPerDestination: 3 }), 4)
    expect(ntfyCalls()).toBe(4)
    expect(d.counters.cappedNotifications).toBe(1)
    expect(d.counters.stormSummaries).toBe(1)
    // A capped finding counts as delivered through the summary.
    expect(d.counters.alertsDispatched).toBe(4)
  })

  test('many capped findings still produce a single summary', async () => {
    const d = await fireMany(makeCtx({ maxPerDestination: 2 }), 7)
    expect(ntfyCalls()).toBe(3)
    expect(d.counters.cappedNotifications).toBe(5)
    expect(d.counters.stormSummaries).toBe(1)
  })

  test('a cap of 0 or an unset cap sends every finding', async () => {
    const off = await fireMany(makeCtx({ maxPerDestination: 0 }), 5)
    expect(ntfyCalls()).toBe(5)
    expect(off.counters.stormSummaries).toBe(0)
    calls = []
    const unset = await fireMany(makeCtx(), 5)
    expect(ntfyCalls()).toBe(5)
    expect(unset.counters.cappedNotifications).toBe(0)
  })

  test('at or under the cap sends no summary', async () => {
    const d = await fireMany(makeCtx({ maxPerDestination: 3 }), 3)
    expect(ntfyCalls()).toBe(3)
    expect(d.counters.stormSummaries).toBe(0)
  })

  test('a failed summary leaves capped findings uncommitted so they retry', async () => {
    // No healthchecks ping: another channel delivering would commit anyway.
    const base = makeCtx()
    const ctx = makeCtx({
      maxPerDestination: 2,
      channels: { ...base.channels, healthchecksUrl: '' },
    })
    // Admitted ntfy sends succeed; the summary (third ntfy call) fails.
    let ntfySeen = 0
    responder = (url) =>
      url === NTFY_URL && ++ntfySeen === 3
        ? new Response('boom', { status: 500 })
        : new Response('ok', { status: 200 })
    const firstHost = nextHostId
    const d = await fireMany(ctx, 4)
    expect(d.counters.stormSummaries).toBe(0)
    expect(d.counters.alertsDispatched).toBe(2)
    const committed = (i: number) =>
      alertStateStore.get(alertStateKey(firstHost + i, `storm-test-${i}`))
    expect(committed(0)).toBeDefined()
    expect(committed(1)).toBeDefined()
    expect(committed(2)).toBeUndefined()
    expect(committed(3)).toBeUndefined()
  })

  test('a delivered summary commits the capped findings', async () => {
    const firstHost = nextHostId
    const base = makeCtx()
    await fireMany(
      makeCtx({
        maxPerDestination: 2,
        channels: { ...base.channels, healthchecksUrl: '' },
      }),
      4
    )
    for (const i of [2, 3])
      expect(
        alertStateStore.get(alertStateKey(firstHost + i, `storm-test-${i}`))
      ).toBeDefined()
  })

  test('a critical alert is never capped, even past the cap', async () => {
    // 10 warnings fill the cap, then a critical to the same ntfy topic.
    const d = await fireMany(makeCtx({ maxPerDestination: 10 }), 11, (i) =>
      i === 10 ? 'critical' : 'warning'
    )
    expect(ntfyCalls()).toBe(11)
    expect(d.counters.cappedNotifications).toBe(0)
    expect(d.counters.stormSummaries).toBe(0)
  })

  test('warnings past the cap are rolled up while a later critical still goes out', async () => {
    const d = await fireMany(makeCtx({ maxPerDestination: 2 }), 5, (i) =>
      i === 4 ? 'critical' : 'warning'
    )
    // 2 warnings + 1 critical individually, 2 warnings in one summary.
    expect(ntfyCalls()).toBe(4)
    expect(d.counters.cappedNotifications).toBe(2)
    expect(d.counters.stormSummaries).toBe(1)
  })

  test('summaries are still sent when a digest flush throws', async () => {
    const d = await createDispatcher(makeCtx({ maxPerDestination: 1 }))
    for (let i = 0; i < 3; i++)
      await d.dispatchFinding({
        hostId: nextHostId++,
        hostName: 'ch-1',
        ruleId: `storm-throw-${i}`,
        ruleType: 'threshold',
        ruleTitle: `Throw rule ${i}`,
        severity: 'warning',
        value: 99,
        label: 'too high',
      })
    const realEntries = alertStateStore.entries
    alertStateStore.entries = () => {
      throw new Error('digest flush boom')
    }
    try {
      await expect(d.flushDigests()).rejects.toThrow('digest flush boom')
    } finally {
      alertStateStore.entries = realEntries
    }
    // 1 individual + 1 summary for the two capped.
    expect(ntfyCalls()).toBe(2)
    expect(d.counters.stormSummaries).toBe(1)
  })

  test('a capped finding that also targets a digest destination is committed once', async () => {
    const base = makeCtx()
    const ctx = makeCtx({
      maxPerDestination: 1,
      channels: {
        ...base.channels,
        webhookUrl: 'https://hooks.example.test/generic',
        healthchecksUrl: '',
      },
      settings: {
        ...base.settings,
        webhookUrl: 'https://hooks.example.test/generic',
        webhookEnabled: true,
      },
    })
    const d = await fireMany(ctx, 3)
    expect(calls).toContain('https://hooks.example.test/generic')
    // One alert per finding: the digest and the summary never both count it.
    expect(d.counters.alertsDispatched).toBe(3)
  })

  test('healthchecks pings are never capped', async () => {
    await fireMany(makeCtx({ maxPerDestination: 1 }), 4)
    expect(calls.filter((u) => u === HC_URL).length).toBe(4)
  })
})

describe('createDispatcher reminder back-off default (#4444)', () => {
  const COOLDOWN = 60_000
  /**
   * An open alert whose last notice was 2 cooldowns ago with 5 flat reminders
   * behind it. A back-off of 24 h would wait 32 cooldowns; a fixed cooldown
   * sends the reminder now. Returns how many ntfy sends the sweep made.
   */
  async function remind(
    severity: 'warning' | 'critical',
    ctxOverrides: Partial<SweepContext>
  ): Promise<number> {
    const hostId = nextHostId++
    const now = Date.now()
    alertStateStore.set(alertStateKey(hostId, 'backoff-test'), {
      severity,
      updatedAt: now - 3_600_000,
      notifiedAt: now - 2 * COOLDOWN,
      firstFiredAt: now - 3_600_000,
      lastNotifiedValue: 99,
      repeatCount: 5,
    })
    const d = await createDispatcher(
      makeCtx({
        cooldown: { defaultMs: COOLDOWN, bySeverity: {}, byRule: {} },
        ...ctxOverrides,
      })
    )
    await d.dispatchFinding({
      hostId,
      hostName: 'ch-1',
      ruleId: 'backoff-test',
      ruleType: 'threshold',
      ruleTitle: 'Back-off test',
      severity,
      value: 99,
      label: 'too high',
    })
    await d.flushDigests()
    await d.flushBusEvents()
    return calls.filter((u) => u === NTFY_URL).length
  }
  const DAY = 1440 * 60_000

  test('the default back-off holds back a warning reminder', async () => {
    expect(await remind('warning', { repeatBackoffMaxMs: DAY })).toBe(0)
  })

  test('a critical reminder keeps the fixed cooldown under the default', async () => {
    expect(await remind('critical', { repeatBackoffMaxMs: DAY })).toBe(1)
  })

  test('an explicit cap applies to critical reminders too', async () => {
    expect(
      await remind('critical', {
        repeatBackoffMaxMs: DAY,
        repeatBackoffExplicit: true,
      })
    ).toBe(0)
  })
})
