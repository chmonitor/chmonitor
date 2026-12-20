/**
 * Slack anti-spam gates. The cooldown keeps changes that arrive minutes apart
 * in one post, a critical never waits, and warnings of summary-only rules
 * reach Slack only in the daily summary. Real dispatcher and real alert-state
 * store; only `globalThis.fetch` is stubbed.
 */

import type { SweepContext } from '../resolve-config'

import { alertStateKey, alertStateStore } from '../../alert-state-store'
import { createDispatcher } from './index'
import {
  isSlackSummaryOnly,
  slackInCooldown,
  stampSlackPost,
} from './slack-gate'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setSystemTime,
  test,
} from 'bun:test'

// The template writes the text; the LLM path has its own suite.
process.env.HEALTH_ALERT_LLM_TEXT = 'false'

const SLACK_URL = 'https://hooks.slack.com/services/T000/B000/gate'
const MIN = 60_000
const HOUR = 60 * MIN
const T0 = new Date('2026-10-20T00:00:00Z').getTime()

const realFetch = globalThis.fetch
let posts: { url: string; body: string }[] = []

beforeEach(() => {
  alertStateStore.clear()
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    posts.push({ url: String(input), body: String(init?.body ?? '') })
    return new Response('ok', { status: 200 })
  }) as typeof fetch
})

afterEach(() => {
  globalThis.fetch = realFetch
  setSystemTime()
})

function makeCtx(overrides: Partial<SweepContext> = {}): SweepContext {
  return {
    settings: {
      webhookUrl: SLACK_URL,
      webhookEnabled: true,
      healthchecksUrl: '',
      browserNotificationsEnabled: false,
      minSeverity: 'warning',
    },
    routes: [],
    pagerDutyFallbackKey: '',
    channels: {
      webhookUrl: SLACK_URL,
      webhookUrlTrusted: true,
      ntfyTrusted: true,
      healthchecksUrl: '',
      opsgenie: null,
      email: null,
      telegram: null,
      ntfy: null,
      pushover: null,
      matrix: null,
      twilio: null,
      channelSettings: {},
    },
    channelSettings: {},
    alertingEnabled: true,
    cooldown: { defaultMs: HOUR, bySeverity: {}, byRule: {} },
    repeatMinDelta: { default: null, byRule: {} },
    repeatBackoffMaxMs: null,
    slackCooldownMs: 10 * MIN,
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

type Finding = {
  hostId: number
  ruleId: string
  severity: 'ok' | 'warning' | 'critical'
}

/** One sweep at `at`; returns the text of every Slack post it made. */
async function sweepAt(
  at: number,
  findings: Finding[],
  ctx: SweepContext = makeCtx()
): Promise<string[]> {
  setSystemTime(new Date(at))
  posts = []
  const dispatcher = await createDispatcher(ctx)
  for (const f of findings) {
    await dispatcher.dispatchFinding({
      hostId: f.hostId,
      hostName: `node_${f.hostId}`,
      ruleId: f.ruleId,
      ruleType: 'threshold',
      ruleTitle: f.ruleId,
      severity: f.severity,
      value: 99,
      label: 'too high',
    })
  }
  await dispatcher.flushDigests()
  await dispatcher.flushBusEvents()
  return posts
    .filter((p) => p.url === SLACK_URL)
    .map((p) => (JSON.parse(p.body) as { text: string }).text)
}

const disk: Finding = { hostId: 1, ruleId: 'disk', severity: 'critical' }
const parts: Finding = { hostId: 2, ruleId: 'parts', severity: 'warning' }

describe('cooldown', () => {
  test('a warning inside the cooldown waits and goes out after it', async () => {
    expect(await sweepAt(T0, [disk])).toHaveLength(1)
    // Two minutes later: the new warning is held, not lost.
    expect(await sweepAt(T0 + 2 * MIN, [disk, parts])).toEqual([])
    // Past the cooldown it is offered again and posted, once.
    const sent = await sweepAt(T0 + 11 * MIN, [disk, parts])
    expect(sent).toHaveLength(1)
    expect(sent[0]).toStartWith('Warning: parts on node_2')
    expect(await sweepAt(T0 + 12 * MIN, [disk, parts])).toEqual([])
  })

  test('warnings that pile up inside the cooldown go out as one message', async () => {
    await sweepAt(T0, [disk])
    const queued = [parts, { ...parts, hostId: 3, ruleId: 'merges' }]
    expect(await sweepAt(T0 + 1 * MIN, [disk, queued[0]])).toEqual([])
    expect(await sweepAt(T0 + 4 * MIN, [disk, ...queued])).toEqual([])
    const sent = await sweepAt(T0 + 11 * MIN, [disk, ...queued])
    expect(sent).toHaveLength(1)
    // The critical that is still open counts in the total.
    expect(sent[0].split('\n')[0]).toBe('2 new, 3 open in total.')
  })

  test('a critical never waits', async () => {
    await sweepAt(T0, [parts])
    const sent = await sweepAt(T0 + 1 * MIN, [parts, disk])
    expect(sent).toHaveLength(1)
    expect(sent[0]).toStartWith('Critical: disk on node_1')
  })

  test('a recovery inside the cooldown waits too', async () => {
    await sweepAt(T0, [parts])
    expect(await sweepAt(T0 + 2 * MIN, [{ ...parts, severity: 'ok' }])).toEqual(
      []
    )
    const sent = await sweepAt(T0 + 11 * MIN, [{ ...parts, severity: 'ok' }])
    expect(sent).toHaveLength(1)
    expect(sent[0]).toStartWith('Resolved: parts on node_2')
  })

  test('0 turns the cooldown off', async () => {
    const ctx = makeCtx({ slackCooldownMs: 0 })
    await sweepAt(T0, [disk], ctx)
    expect(await sweepAt(T0 + 1 * MIN, [disk, parts], ctx)).toHaveLength(1)
  })
})

describe('one message per post, none for unchanged state', () => {
  test('several new findings in one sweep are one post', async () => {
    const sent = await sweepAt(T0, [
      parts,
      { ...parts, hostId: 3 },
      { ...parts, hostId: 4 },
    ])
    expect(sent).toHaveLength(1)
    expect(sent[0]).toStartWith('Warning: parts on node_2, node_3, node_4')
  })

  test('an open alert is not posted again while nothing changes', async () => {
    expect(await sweepAt(T0, [disk, parts])).toHaveLength(1)
    for (const at of [5 * MIN, 30 * MIN, 2 * HOUR, 5 * HOUR]) {
      expect(await sweepAt(T0 + at, [disk, parts])).toEqual([])
    }
  })
})

describe('summary-only rules', () => {
  const summary = makeCtx({ slackSummaryRules: ['parts*'] })

  test('a warning of the rule never posts live', async () => {
    expect(await sweepAt(T0, [parts], summary)).toEqual([])
  })

  test('its recovery does not post either', async () => {
    await sweepAt(T0, [parts], summary)
    expect(
      await sweepAt(T0 + 20 * MIN, [{ ...parts, severity: 'ok' }], summary)
    ).toEqual([])
  })

  test('a critical of the rule and other rules still post live', async () => {
    expect(
      await sweepAt(T0, [{ ...parts, severity: 'critical' }, disk], summary)
    ).toHaveLength(1)
  })

  test('open warnings of the rule arrive once a day in the summary', async () => {
    alertStateStore.set(alertStateKey(2, 'parts'), {
      severity: 'warning',
      updatedAt: T0 - 5 * HOUR,
      notifiedAt: T0,
      firstFiredAt: T0 - 5 * HOUR,
      firstValue: 40,
      lastNotifiedValue: 99,
    })
    const sent = await sweepAt(T0 + 1 * MIN, [parts], summary)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toStartWith('Daily summary: 1 still open')
    expect(sent[0]).toContain('Still warning: parts on node_2')
    expect(sent[0]).toContain('open for 5 h')
    // Same day, later sweeps: silent.
    expect(await sweepAt(T0 + 3 * HOUR, [parts], summary)).toEqual([])
  })
})

describe('gate helpers', () => {
  test('the cooldown clock starts at a post and ends after the cooldown', () => {
    expect(slackInCooldown(SLACK_URL, 10 * MIN, T0)).toBe(false)
    stampSlackPost(SLACK_URL, T0)
    expect(slackInCooldown(SLACK_URL, 10 * MIN, T0 + 9 * MIN)).toBe(true)
    expect(slackInCooldown(SLACK_URL, 10 * MIN, T0 + 10 * MIN)).toBe(false)
    expect(slackInCooldown(SLACK_URL, 0, T0 + 1)).toBe(false)
    expect(slackInCooldown('https://hooks.slack.com/other', 10 * MIN, T0)).toBe(
      false
    )
  })

  test('the cooldown marker is not an open alert and holds no URL', () => {
    stampSlackPost(SLACK_URL, T0)
    const [[key, record]] = [...alertStateStore.entries()]
    expect(record.severity).toBe('ok')
    expect(key).not.toContain('slack.com')
  })

  const decision = { previousSeverity: 'ok' as const }
  const rules = ['parts*', 'db-*-lag']
  test.each([
    ['a warning of a listed rule', 'parts-count', 'warning', false, true],
    ['a glob in the middle', 'db-eu-lag', 'warning', false, true],
    ['a critical of a listed rule', 'parts-count', 'critical', false, false],
    ['a warning of another rule', 'disk', 'warning', false, false],
  ] as const)('%s', (_name, ruleId, effective, isRecovery, expected) => {
    expect(
      isSlackSummaryOnly(rules, { ruleId, effective, isRecovery, decision })
    ).toBe(expected)
  })

  test('a recovery follows the severity it recovers from', () => {
    const base = { ruleId: 'parts-count', effective: 'ok' as const }
    expect(
      isSlackSummaryOnly(rules, {
        ...base,
        isRecovery: true,
        decision: { previousSeverity: 'warning' },
      })
    ).toBe(true)
    expect(
      isSlackSummaryOnly(rules, {
        ...base,
        isRecovery: true,
        decision: { previousSeverity: 'critical' },
      })
    ).toBe(false)
  })

  test('no rules means nothing is summary-only', () => {
    const f = {
      ruleId: 'parts',
      effective: 'warning' as const,
      isRecovery: false,
      decision,
    }
    expect(isSlackSummaryOnly(undefined, f)).toBe(false)
    expect(isSlackSummaryOnly([], f)).toBe(false)
  })
})
