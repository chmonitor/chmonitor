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

describe('assertReadOnlyStatement — rejects side-effecting functions', () => {
  // Each entry passes the leading-keyword check but has a side effect:
  // session control, server state, global locks, remote SQL, server files,
  // statistics, or sequences.
  const deniedCalls = [
    ['pg_terminate_backend', 'SELECT pg_terminate_backend(1234)'],
    ['pg_cancel_backend', 'SELECT pg_cancel_backend(1234)'],
    ['pg_reload_conf', 'SELECT pg_reload_conf()'],
    ['pg_rotate_logfile', 'SELECT pg_rotate_logfile()'],
    ['set_config', "SELECT set_config('statement_timeout', '0', false)"],
    ['pg_advisory_lock', 'SELECT pg_advisory_lock(42)'],
    ['pg_try_advisory_lock', 'SELECT pg_try_advisory_lock(42)'],
    ['pg_advisory_xact_lock', 'SELECT pg_advisory_xact_lock(42)'],
    ['pg_advisory_unlock', 'SELECT pg_advisory_unlock(42)'],
    ['dblink_exec', "SELECT dblink_exec('dbname=x', 'DELETE FROM t')"],
    ['dblink', "SELECT * FROM dblink('dbname=x', 'SELECT 1') AS t(n int)"],
    ['lo_import', "SELECT lo_import('/etc/passwd')"],
    ['lo_export', "SELECT lo_export(1234, '/tmp/x')"],
    ['pg_read_file', "SELECT pg_read_file('/etc/passwd')"],
    ['pg_read_binary_file', "SELECT pg_read_binary_file('/etc/passwd')"],
    ['pg_ls_dir', "SELECT pg_ls_dir('/')"],
    ['pg_stat_reset', 'SELECT pg_stat_reset()'],
    ['pg_stat_reset_shared', "SELECT pg_stat_reset_shared('bgwriter')"],
    ['nextval', "SELECT nextval('s')"],
    ['setval', "SELECT setval('s', 1)"],
  ] as const

  for (const [name, sql] of deniedCalls) {
    test(`rejects ${name}`, () => {
      expect(() => assertReadOnlyStatement(sql)).toThrow(
        new RegExp(`Function "${name}" is not allowed`, 'i')
      )
    })
  }

  test('rejects a denied call inside a CTE', () => {
    expect(() =>
      assertReadOnlyStatement(
        'WITH x AS (SELECT pg_terminate_backend(1234)) SELECT * FROM x'
      )
    ).toThrow(/pg_terminate_backend/)
  })

  test('rejects case variants, schema qualification, and spacing', () => {
    expect(() =>
      assertReadOnlyStatement('SELECT PG_TERMINATE_BACKEND(1234)')
    ).toThrow(/pg_terminate_backend/i)
    expect(() =>
      assertReadOnlyStatement('SELECT pg_catalog.pg_terminate_backend(1234)')
    ).toThrow(/pg_terminate_backend/)
    expect(() =>
      assertReadOnlyStatement('SELECT pg_terminate_backend (1234)')
    ).toThrow(/pg_terminate_backend/)
    expect(() =>
      assertReadOnlyStatement('SELECT pg_terminate_backend/*x*/(1234)')
    ).toThrow(/pg_terminate_backend/)
  })
})

describe('assertReadOnlyStatement — no false positives', () => {
  const acceptedLookAlikes = [
    ['harmless aggregate', 'SELECT count(*) FROM t'],
    [
      'column named like a denied function, no parens',
      'SELECT pg_terminate_backend FROM t',
    ],
    [
      'string literal containing the name',
      "SELECT 'pg_terminate_backend(1234)' AS s",
    ],
    ['dollar-quoted literal', 'SELECT $$pg_terminate_backend(1234)$$'],
    ['line comment', 'SELECT 1 -- pg_terminate_backend(1234)'],
    ['block comment', 'SELECT 1 /* set_config(...) */'],
    [
      'identifier with the name as a substring',
      'SELECT my_pg_terminate_backend FROM t',
    ],
    ['identifier ending in a denied prefix', 'SELECT my_dblink_exec FROM t'],
  ] as const

  for (const [label, sql] of acceptedLookAlikes) {
    test(`accepts ${label}`, () => {
      expect(() => assertReadOnlyStatement(sql)).not.toThrow()
    })
  }

  test('accepts a denied name inside an E-string with an escaped quote', () => {
    expect(() =>
      assertReadOnlyStatement("SELECT E'a\\' pg_terminate_backend(' AS s")
    ).not.toThrow()
  })
})
