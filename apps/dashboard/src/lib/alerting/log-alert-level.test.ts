/**
 * The log alert level decides which text_log rows the built-in rule counts.
 * These tests pin the env parsing, the SQL, and that the rule takes the level
 * as an input (no shared state), because a wrong level means missed or noisy
 * alerts.
 */

import { BUILTIN_RULES } from './builtin-rules'
import {
  buildLogEntriesSql,
  getEnvLogAlertLevel,
  logAlertLevelsAtOrAbove,
  parseLogAlertLevel,
} from './log-alert-level'
import { bindRule } from './rule-registry'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'

const ENV = 'HEALTH_LOG_ALERT_MIN_LEVEL'
const rule = () => {
  const r = BUILTIN_RULES.find((x) => x.id === 'fatal-log-entries')
  if (!r) throw new Error('fatal-log-entries rule missing')
  return r
}

beforeEach(() => {
  delete process.env[ENV]
})
afterEach(() => {
  delete process.env[ENV]
})

describe('parseLogAlertLevel', () => {
  test('accepts the four levels in any case, rejects the rest', () => {
    expect(parseLogAlertLevel('error')).toBe('Error')
    expect(parseLogAlertLevel(' WARNING ')).toBe('Warning')
    expect(parseLogAlertLevel('Notice')).toBeNull()
    expect(parseLogAlertLevel("Fatal') OR 1=1 --")).toBeNull()
    expect(parseLogAlertLevel(undefined)).toBeNull()
  })
})

describe('env level', () => {
  test('is read when valid; unset or junk is null', () => {
    expect(getEnvLogAlertLevel()).toBeNull()
    process.env[ENV] = 'Error'
    expect(getEnvLogAlertLevel()).toBe('Error')
    process.env[ENV] = 'loud'
    expect(getEnvLogAlertLevel()).toBeNull()
  })
})

describe('SQL', () => {
  test('each level counts itself and every more severe level', () => {
    expect(logAlertLevelsAtOrAbove('Fatal')).toEqual(['Fatal'])
    expect(logAlertLevelsAtOrAbove('Critical')).toEqual(['Fatal', 'Critical'])
    expect(buildLogEntriesSql('Error')).toContain(
      "level IN ('Fatal', 'Critical', 'Error')"
    )
    expect(buildLogEntriesSql('Warning')).toContain(
      "level IN ('Fatal', 'Critical', 'Error', 'Warning')"
    )
  })
})

describe('fatal-log-entries rule', () => {
  test('as declared it carries the default level and does not read env', () => {
    process.env[ENV] = 'Warning'
    expect(rule().id).toBe('fatal-log-entries')
    expect(rule().sql).toContain("level IN ('Fatal')")
    expect(rule().title).toBe('Log entries at or above Fatal')
    expect(rule().valueKey).toBe('log_count')
    expect(rule().sql).toContain('AS log_count')
  })

  test('bind takes the level as input, and two contexts do not interfere', () => {
    const a = bindRule(rule(), { logAlertLevel: 'Error' })
    const b = bindRule(rule(), { logAlertLevel: 'Warning' })
    expect(a.sql).toContain("level IN ('Fatal', 'Critical', 'Error')")
    expect(b.sql).toContain(
      "level IN ('Fatal', 'Critical', 'Error', 'Warning')"
    )
    expect(a.title).toBe('Log entries at or above Error')
    expect(a.description).toContain('at or above Error')
    expect(a.formatLabel?.(3)).toBe('3 log entries at or above Error')
    expect(rule().sql).toContain("level IN ('Fatal')")
  })

  test('a rule without bind is returned unchanged', () => {
    const plain = BUILTIN_RULES.find((r) => !r.bind)
    expect(plain).toBeDefined()
    if (plain) expect(bindRule(plain, { logAlertLevel: 'Error' })).toBe(plain)
  })
})
