/**
 * Every built-in alert rule's SQL is parsed in the default test suite.
 *
 * A rule that names a renamed or version-gated column only fails when it
 * fires, or silently never fires. `bun scripts/verify-alerting.ts` runs the
 * rules against a real ClickHouse, but nothing runs it in CI, so this corpus
 * test is the cheap always-on net: it runs each rule's SQL (every versioned
 * variant, when a rule has them) through the same `validateSqlQuery` the
 * agent path uses (`lib/insights/collectors.ts` `passesSqlValidator`) and
 * checks that a rule with `tableCheck` really names that table.
 *
 * If a rule fails here, fix the rule in its own change; do not weaken the
 * check. New rules are covered automatically by the loop over BUILTIN_RULES.
 */

import type { AlertRuleDef } from '../rule-registry'

import { BUILTIN_RULES } from '../builtin-rules'
import { describe, expect, test } from 'bun:test'
import { validateSqlQuery } from '@chm/sql-builder'

/** The SQL a rule runs, one entry per versioned variant. */
function sqlVariants(rule: AlertRuleDef): { label: string; sql: string }[] {
  // `sql` is a plain string today; the cast keeps versioned variants
  // (`{ since, sql }[]`, as QueryConfig has) covered if the type grows them.
  const sql = rule.sql as string | { since?: string; sql: string }[] | undefined
  if (!sql) return []
  if (Array.isArray(sql)) {
    return sql.map((variant) => ({
      label: `since ${variant.since ?? '?'}`,
      sql: variant.sql,
    }))
  }
  return [{ label: 'sql', sql }]
}

describe('built-in alert rule SQL', () => {
  test('the validator under test is the real one (a leaked mock must not make this vacuous)', () => {
    expect(() => validateSqlQuery('DROP TABLE users')).toThrow()
  })

  const cases = BUILTIN_RULES.flatMap((rule) =>
    sqlVariants(rule).map((variant) => ({ rule, ...variant }))
  )

  test('every built-in rule contributes SQL', () => {
    expect(cases.length).toBeGreaterThanOrEqual(BUILTIN_RULES.length)
  })

  for (const { rule, label, sql } of cases) {
    test(`${rule.id} (${label}) parses`, () => {
      expect(() => validateSqlQuery(sql)).not.toThrow()
    })

    if (rule.tableCheck) {
      test(`${rule.id} references ${rule.tableCheck}`, () => {
        // Base table name: `keeper-unavailable` reads error_log through
        // `merge('system', '^error_log')`, so the dotted name is not literal.
        const table = rule.tableCheck?.split('.').pop() ?? rule.tableCheck
        expect(sql.toLowerCase()).toContain(String(table).toLowerCase())
      })
    }
  }
})
