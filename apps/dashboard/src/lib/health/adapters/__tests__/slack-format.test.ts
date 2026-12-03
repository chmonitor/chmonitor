/**
 * Every Slack payload the health builders emit stays Slack-native: no tables,
 * no pipe rows, no code fences, and inside Slack's size limits.
 */

import type { AlertPayload } from '../types'

import {
  buildSlackBody,
  buildSlackBotDetails,
  buildSlackBotDigestDetails,
  buildSlackBotStandingParent,
  buildSlackDigestBody,
  buildWebhookDeltaDispatchBody,
  buildWebhookDigestDispatchBody,
} from '../index'
import { slackFormatProblems } from './slack-format'
import { describe, expect, test } from 'bun:test'

const SLACK = 'https://hooks.slack.com/services/T/B/x'

function finding(over: Partial<AlertPayload> = {}): AlertPayload {
  return {
    severity: 'warning',
    hostLabel: 'node-1',
    hostId: 1,
    metric: 'disk-usage',
    value: 82,
    warnThreshold: 80,
    critThreshold: 90,
    title: 'Disk usage',
    label: 'db.events 82% used',
    timestamp: '2026-10-30T02:20:00.000Z',
    dashboardUrl: 'https://chm.example.com/health?host=1',
    runbookUrls: ['https://docs.example.com/disk'],
    ...over,
  }
}

/** n findings across n rules, with long names to push toward the limits. */
const rules = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    finding({
      hostId: i % 3,
      hostLabel: `node-${i % 3}`,
      metric: `rule-${i}`,
      title: `Rule ${i} ${'x'.repeat(300)}`,
      label: `table-${i} ${'y'.repeat(300)}`,
    })
  )
const sameRule = (n: number) =>
  Array.from({ length: n }, (_, i) => finding({ label: `table-${i}` }))

const cases: [string, unknown][] = [
  ['single alert', buildSlackBody(finding())],
  [
    'digest small',
    buildSlackDigestBody([finding(), finding({ metric: 'cpu', title: 'CPU' })]),
  ],
  ['digest large (many rules)', buildSlackDigestBody(rules(60))],
  ['digest large (one rule)', buildSlackDigestBody(sameRule(80))],
  [
    'delta',
    buildWebhookDeltaDispatchBody({
      url: SLACK,
      payloads: [finding(), finding({ severity: 'recovery' })],
      open: 12,
    }).body,
  ],
  [
    'digest via dispatch selector',
    buildWebhookDigestDispatchBody({ url: SLACK, payloads: rules(8) }).body,
  ],
  ['bot parent open', buildSlackBotStandingParent({ critical: 2, warning: 5 })],
  [
    'bot parent clear',
    buildSlackBotStandingParent({ critical: 0, warning: 0 }),
  ],
  ['bot details single', buildSlackBotDetails(finding())],
  [
    'bot details digest small',
    buildSlackBotDigestDetails([
      finding(),
      finding({ metric: 'cpu', title: 'CPU' }),
    ]),
  ],
  ['bot details digest many rules', buildSlackBotDigestDetails(rules(60))],
  ['bot details digest one big rule', buildSlackBotDigestDetails(sameRule(80))],
]

describe('slack payloads are Slack-native', () => {
  for (const [name, body] of cases) {
    test(name, () => {
      expect(slackFormatProblems(body)).toEqual([])
    })
  }
})

describe('the lint itself', () => {
  test('flags pipe rows, fences, table blocks and oversize text', () => {
    const bad = {
      text: 'a | b | c',
      blocks: [
        { type: 'table', rows: [] },
        { type: 'section', text: { type: 'mrkdwn', text: '```\nx  y\n```' } },
        { type: 'section', text: { type: 'mrkdwn', text: 'z'.repeat(3001) } },
      ],
    }
    expect(slackFormatProblems(bad)).toHaveLength(4)
  })
})

describe('shape of the new messages', () => {
  test('webhook digest: summary, at most 5 bullets, +N more, link', () => {
    const body = buildSlackDigestBody(rules(8))
    const lines = (body.blocks?.[0].text?.text ?? '').split('\n')
    expect(lines).toHaveLength(1 + 5 + 1)
    expect(lines.slice(1).every((l) => l.startsWith('• '))).toBe(true)
    expect(lines.at(-1)).toBe('• _+3 more_')
    expect(body.blocks?.at(-1)?.elements?.[0].text).toContain('Open dashboard')
  })

  test('bot digest details: a titled section with fields, bullets per object', () => {
    const body = buildSlackBotDigestDetails(sameRule(10))
    const blocks = (body.blocks ?? []) as {
      type: string
      text?: { text: string }
      fields?: { text: string }[]
    }[]
    const group = blocks[1]
    expect(group.text?.text).toContain('*Disk usage (10)*')
    expect(group.fields?.map((f) => f.text.split(':')[0])).toEqual([
      '*Host',
      '*Threshold',
      '*Since',
    ])
    const bullets = blocks[2].text?.text.split('\n') ?? []
    expect(bullets).toHaveLength(9) // 8 objects + "+2 more"
    expect(bullets.at(-1)).toBe('• _+2 more_')
  })
})
