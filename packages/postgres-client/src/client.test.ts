/**
 * Pure unit tests for the Postgres read-only SQL gate.
 *
 * `assertReadOnlyStatement` runs before any connection is opened, so these
 * cases need no live Postgres and always execute in the default unit CI job.
 * Wire-level checks (session read-only pin, SQLSTATE classification, timeouts)
 * stay in `client.integration.test.ts`.
 */

import { assertReadOnlyStatement } from './client'
import { describe, expect, test } from 'bun:test'

describe('assertReadOnlyStatement — accepted statements', () => {
  const readOnlyStatements = [
    ['SELECT', 'SELECT 1'],
    ['lowercase SELECT', 'select 1'],
    ['WITH', 'WITH x AS (SELECT 1) SELECT * FROM x'],
    ['SHOW', 'SHOW server_version'],
    ['EXPLAIN', 'EXPLAIN SELECT 1'],
    ['TABLE', 'TABLE pg_catalog.pg_class'],
    ['VALUES', 'VALUES (1), (2)'],
  ] as const

  for (const [label, sql] of readOnlyStatements) {
    test(`accepts ${label}`, () => {
      expect(() => assertReadOnlyStatement(sql)).not.toThrow()
    })
  }

  test('allows trailing semicolons and surrounding whitespace', () => {
    expect(() => assertReadOnlyStatement('SELECT 1;')).not.toThrow()
    expect(() => assertReadOnlyStatement('  SELECT 1;;;  ')).not.toThrow()
  })
})

describe('assertReadOnlyStatement — rejected statements', () => {
  const writeStatements = [
    ['INSERT', 'INSERT INTO t VALUES (1)'],
    ['UPDATE', 'UPDATE t SET a = 1'],
    ['DELETE', 'DELETE FROM t'],
    ['DROP', 'DROP TABLE t'],
    ['CREATE', 'CREATE TEMP TABLE should_not_exist (id int)'],
  ] as const

  for (const [label, sql] of writeStatements) {
    test(`rejects ${label}`, () => {
      expect(() => assertReadOnlyStatement(sql)).toThrow(
        /read-only statements are allowed/i
      )
    })
  }

  test('rejects a multi-statement string', () => {
    expect(() => assertReadOnlyStatement('SELECT 1; DROP TABLE t')).toThrow(
      /single SQL statement/i
    )
    expect(() => assertReadOnlyStatement('SELECT 1; SELECT 2')).toThrow(
      /single SQL statement/i
    )
  })

  test('rejects an empty or semicolon-only statement', () => {
    expect(() => assertReadOnlyStatement('')).toThrow(/empty SQL statement/i)
    expect(() => assertReadOnlyStatement('   ')).toThrow(/empty SQL statement/i)
    expect(() => assertReadOnlyStatement(';')).toThrow(/empty SQL statement/i)
  })
})
