/**
 * The plain-text alert message: what changed, where, since when, in a few
 * sentences. These tests pin the deterministic template (the fallback when no
 * LLM is configured) and the validator that decides whether an LLM answer may
 * be posted.
 */

import type { AlertPayload } from '../types'

import {
  ALERT_TEXT_MAX_CHARS,
  alertTextFacts,
  frameAlertText,
  renderAlertText,
  validateAlertText,
} from '../alert-text'
import { describe, expect, test } from 'bun:test'

const HOUR = 3_600_000

function finding(over: Partial<AlertPayload> = {}): AlertPayload {
  return {
    severity: 'critical',
    hostLabel: 'db_x',
    hostId: 1,
    metric: 'disk',
    value: 93,
    warnThreshold: 80,
    critThreshold: 90,
    title: 'Disk usage',
    label: 'volume_a 93% full',
    timestamp: '2026-01-01T00:00:00.000Z',
    ...over,
  }
}

const text = (
  payloads: AlertPayload[],
  options: Parameters<typeof alertTextFacts>[1] = {}
) => renderAlertText(alertTextFacts(payloads, options))

describe('what changed since the last post', () => {
  test('a new critical says where and how bad', () => {
    expect(text([finding()])).toBe(
      'Critical: Disk usage on db_x (volume_a 93% full), value 93 (warn 80, crit 90).'
    )
  })

  test('a warning that became critical says it got worse', () => {
    expect(text([finding({ escalated: true })])).toStartWith(
      'Now critical: Disk usage on db_x'
    )
  })

  test('a reminder says how long it has been open and the old value', () => {
    expect(text([finding({ stillOpenMs: 3 * HOUR, previousValue: 88 })])).toBe(
      'Still critical: Disk usage on db_x (volume_a 93% full), value 93, was 88 (warn 80, crit 90), open for 3 h.'
    )
  })

  test('a resolved alert is one short line', () => {
    const line = text(
      [finding({ severity: 'recovery', firedForMs: 2 * HOUR })],
      { open: 0 }
    )
    expect(line).toBe(
      'Resolved: Disk usage on db_x (volume_a 93% full), after 2 h. All clear.'
    )
    expect(line.split('\n')).toHaveLength(1)
  })

  test('a resolved alert says how many are still open', () => {
    expect(text([finding({ severity: 'recovery' })], { open: 2 })).toEndWith(
      ' 2 still open.'
    )
  })

  test('an unchanged open alert is not "new"', () => {
    const [group] = alertTextFacts([finding({ stillOpenMs: HOUR })]).groups
    expect(group.change).toBe('open')
  })
})

describe('several alerts in one message', () => {
  test('findings of one rule on one host become one sentence', () => {
    const many = ['a', 'b', 'c', 'd', 'e'].map((t) =>
      finding({ label: `table_${t}` })
    )
    expect(text(many)).toBe(
      'Critical: Disk usage on db_x (table_a, table_b, table_c, +2 more), 5 findings.'
    )
  })

  test('rules on the same host name the host once, in the headline', () => {
    const out = text([
      finding(),
      finding({ metric: 'cpu', title: 'CPU load', label: '97%', value: 97 }),
    ]).split('\n')
    expect(out[0]).toBe('2 new alerts on db_x.')
    expect(out.slice(1).join('\n')).not.toContain('db_x')
  })

  test('new, resolved and the open total fit in one headline', () => {
    const out = text(
      [
        finding(),
        finding({ metric: 'cpu', title: 'CPU load', severity: 'recovery' }),
      ],
      { open: 7 }
    ).split('\n')
    expect(out[0]).toBe('1 new, 1 resolved, 7 open in total on db_x.')
  })

  test('the most severe rule comes first', () => {
    const out = text([
      finding({ severity: 'warning', metric: 'a', title: 'Rule A' }),
      finding({ severity: 'critical', metric: 'b', title: 'Rule B' }),
    ]).split('\n')
    expect(out[1]).toStartWith('- Critical: Rule B')
    expect(out[2]).toStartWith('- Warning: Rule A')
  })

  test('many rules: a few listed, the rest counted', () => {
    const rules = Array.from({ length: 9 }, (_, i) =>
      finding({ metric: `rule_${i}`, title: `Rule ${i}`, hostLabel: `h${i}` })
    )
    const out = text(rules).split('\n')
    expect(out).toHaveLength(6)
    expect(out.at(-1)).toBe(
      '- +5 more findings in 5 other rules, see the dashboard.'
    )
  })

  test('the daily summary lists what is still open', () => {
    const out = text(
      [
        finding({ stillOpenMs: 30 * HOUR, severity: 'warning' }),
        finding({
          metric: 'cpu',
          title: 'CPU load',
          severity: 'warning',
          stillOpenMs: 26 * HOUR,
        }),
      ],
      { summary: true }
    ).split('\n')
    expect(out[0]).toBe('Daily summary: 2 still open on db_x.')
    expect(out[1]).toContain('Still warning: Disk usage')
    expect(out[1]).toContain('open for 30 h')
  })
})

describe('the message is plain text', () => {
  const samples: [string, AlertPayload[]][] = [
    ['one alert', [finding()]],
    ['a resolved alert', [finding({ severity: 'recovery' })]],
    [
      'many rules',
      Array.from({ length: 30 }, (_, i) =>
        finding({ metric: `r${i}`, title: `Rule ${i}`, hostLabel: `h${i}` })
      ),
    ],
    [
      'hostile names',
      [
        finding({
          hostLabel: 'h | <!channel> *x* `y`',
          title: 'T | U',
          label: 'a | b | c',
        }),
      ],
    ],
  ]
  for (const [name, payloads] of samples) {
    test(`${name}: no table rows, bold, code or markup`, () => {
      const out = text(payloads)
      expect(out).not.toContain('|')
      expect(out).not.toContain('`')
      expect(out).not.toMatch(/^\s*[|#>]/m)
      expect(out.length).toBeLessThanOrEqual(ALERT_TEXT_MAX_CHARS + 400)
    })
  }

  test('long names are clipped', () => {
    const out = text([
      finding({ title: 'x'.repeat(500), label: 'y'.repeat(500) }),
    ])
    expect(out.length).toBeLessThan(400)
  })

  test('the deployment prefix, tags and link frame the text, never a writer', () => {
    const p = finding({
      instanceName: 'prod_a',
      metadata: { team: 'db' },
      dashboardUrl: 'https://chm.example.com/health?host=1',
    })
    expect(frameAlertText('Hello.', [p])).toBe(
      '[prod_a] Hello.\nteam=db\nhttps://chm.example.com/health?host=1'
    )
    expect(frameAlertText('Hello.', [finding()])).toBe('Hello.')
  })
})

describe('validateAlertText', () => {
  const facts = alertTextFacts([finding()])

  test('accepts the template and a human sounding rewrite', () => {
    expect(validateAlertText(renderAlertText(facts), facts)).toBeNull()
    expect(
      validateAlertText(
        'Disk usage on db_x is at 93, above the critical limit of 90. The volume_a volume is nearly full.',
        facts
      )
    ).toBeNull()
  })

  test.each([
    ['', 'empty'],
    ['x'.repeat(ALERT_TEXT_MAX_CHARS + 1), 'too long'],
    ['1\n2\n3\n4\n5\n6\n7', 'too many lines'],
    ['| Status | Where |\n| --- | --- |', 'markup characters'],
    ['*Disk* is full on db_x', 'markup characters'],
    ['<!channel> disk is full', 'markup characters'],
    ['# Disk\nfull on db_x', 'markdown block'],
    ['Disk is full, see https://evil.example/x', 'link'],
    ['@channel disk is full', 'channel mention'],
    ['Disk is full \u{1F534}', 'emoji'],
    ['Disk is at 97, over 90', 'number 97 not in the facts'],
  ])('rejects %j', (candidate, reason) => {
    expect(validateAlertText(candidate, facts)).toBe(reason)
  })
})
