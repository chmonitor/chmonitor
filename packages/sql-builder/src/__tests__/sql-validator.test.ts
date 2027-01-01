/**
 * SQL Validator Tests
 */

import {
  SQL_PATTERNS,
  stripSqlComments,
  validateSqlQuery,
} from '../sql-validator'
import { describe, expect, test } from 'bun:test'

// A global mock.module of @chm/sql-builder would hide every validation test.
// Fail loudly instead of skipping: a mocked security gate must never look green.
const actuallyMocked = (() => {
  try {
    validateSqlQuery('DROP TABLE users')
    return true
  } catch {
    return false
  }
})()

if (actuallyMocked) {
  throw new Error(
    'validateSqlQuery is globally mocked - the SQL-validator security tests cannot run. Fix the leaking mock (see plans/150-sql-builder-mock-leak.md).'
  )
}

describe('SQL_PATTERNS', () => {
  test('should have all required patterns', () => {
    expect(SQL_PATTERNS.DANGEROUS_KEYWORDS).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.EXECUTION_COMMANDS).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.LINE_COMMENT).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.BLOCK_COMMENT_START).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.BLOCK_COMMENT_END).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.CHAINED_DANGEROUS).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.STRING_INJECTION_SINGLE).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.STRING_INJECTION_DOUBLE).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.STRING_INJECTION_OR_SINGLE).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.TAUTOLOGY).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.UNION_INJECTION).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.SET_COMMAND).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.SYSTEM_COMMAND).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.KILL_COMMAND).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.ATTACH_DETACH).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.PERMISSION_COMMANDS).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.INTO_FILE_WRITE).toBeInstanceOf(RegExp)
    expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS).toBeInstanceOf(RegExp)
  })

  describe('DANGEROUS_KEYWORDS pattern', () => {
    test('should match DROP keyword', () => {
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('DROP TABLE users')).toBe(
        true
      )
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('drop table users')).toBe(
        true
      )
    })

    test('should match DELETE keyword', () => {
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('DELETE FROM users')).toBe(
        true
      )
    })

    test('should match INSERT keyword', () => {
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('INSERT INTO users')).toBe(
        true
      )
    })

    test('should match UPDATE keyword', () => {
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('UPDATE users SET')).toBe(
        true
      )
    })

    test('should match ALTER keyword', () => {
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('ALTER TABLE users')).toBe(
        true
      )
    })

    test('should match CREATE keyword', () => {
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('CREATE TABLE users')).toBe(
        true
      )
    })

    test('should match TRUNCATE keyword', () => {
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('TRUNCATE TABLE users')).toBe(
        true
      )
    })

    test('should match RENAME keyword', () => {
      expect(
        SQL_PATTERNS.DANGEROUS_KEYWORDS.test('RENAME TABLE old TO new')
      ).toBe(true)
    })

    // Regression: REPLACE is NOT a DANGEROUS_KEYWORD because it collides with
    // ClickHouse's read-only `replace()` string function. DDL REPLACE is still
    // blocked end-to-end (statement-prefix check + CHAINED_DANGEROUS) — see the
    // "should reject REPLACE statements" / "should allow replace() function"
    // tests below.
    test('should NOT match REPLACE keyword (collides with replace() function)', () => {
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('REPLACE TABLE t1')).toBe(
        false
      )
      expect(
        SQL_PATTERNS.DANGEROUS_KEYWORDS.test("replace(query, 'a', 'b')")
      ).toBe(false)
    })

    test('should not match SELECT', () => {
      expect(SQL_PATTERNS.DANGEROUS_KEYWORDS.test('SELECT * FROM users')).toBe(
        false
      )
    })
  })

  describe('EXECUTION_COMMANDS pattern', () => {
    test('should match EXEC', () => {
      expect(SQL_PATTERNS.EXECUTION_COMMANDS.test('EXEC sp_name')).toBe(true)
    })

    test('should match EXECUTE', () => {
      expect(SQL_PATTERNS.EXECUTION_COMMANDS.test('EXECUTE sp_name')).toBe(true)
    })

    test('should match SCRIPT', () => {
      expect(SQL_PATTERNS.EXECUTION_COMMANDS.test('SCRIPT something')).toBe(
        true
      )
    })

    test('should not match SELECT', () => {
      expect(SQL_PATTERNS.EXECUTION_COMMANDS.test('SELECT * FROM t')).toBe(
        false
      )
    })
  })

  describe('LINE_COMMENT pattern', () => {
    test('should match line comments', () => {
      expect(SQL_PATTERNS.LINE_COMMENT.test('-- comment')).toBe(true)
      expect(SQL_PATTERNS.LINE_COMMENT.test('--comment')).toBe(false)
    })

    test('should not match double dash in string', () => {
      // This pattern matches line comments specifically
      expect(SQL_PATTERNS.LINE_COMMENT.test('-- ')).toBe(true)
    })
  })

  describe('BLOCK_COMMENT patterns', () => {
    test('should match block comment start', () => {
      expect(SQL_PATTERNS.BLOCK_COMMENT_START.test('/* comment')).toBe(true)
    })

    test('should match block comment end', () => {
      expect(SQL_PATTERNS.BLOCK_COMMENT_END.test('comment */')).toBe(true)
    })
  })

  describe('CHAINED_DANGEROUS pattern', () => {
    test('should match chained DROP', () => {
      expect(SQL_PATTERNS.CHAINED_DANGEROUS.test('; DROP TABLE users')).toBe(
        true
      )
    })

    test('should match chained DELETE', () => {
      expect(SQL_PATTERNS.CHAINED_DANGEROUS.test(';DELETE FROM t')).toBe(true)
    })

    test('should match chained INSERT', () => {
      expect(SQL_PATTERNS.CHAINED_DANGEROUS.test('; INSERT INTO t')).toBe(true)
    })

    test('should match chained UPDATE', () => {
      expect(SQL_PATTERNS.CHAINED_DANGEROUS.test(';UPDATE t SET')).toBe(true)
    })

    test('should match chained RENAME', () => {
      expect(
        SQL_PATTERNS.CHAINED_DANGEROUS.test('; RENAME TABLE old TO new')
      ).toBe(true)
    })

    test('should match chained REPLACE', () => {
      expect(SQL_PATTERNS.CHAINED_DANGEROUS.test(';REPLACE TABLE t1')).toBe(
        true
      )
    })

    test('should not match non-chained statements', () => {
      expect(SQL_PATTERNS.CHAINED_DANGEROUS.test('SELECT * FROM t')).toBe(false)
    })
  })

  describe('STRING_INJECTION patterns', () => {
    test('should match single quote injection', () => {
      expect(SQL_PATTERNS.STRING_INJECTION_SINGLE.test("'; DROP TABLE--")).toBe(
        true
      )
    })

    test('should match single quote OR injection', () => {
      expect(SQL_PATTERNS.STRING_INJECTION_OR_SINGLE.test("' OR '1'='1")).toBe(
        true
      )
    })

    test('should match double quote injection', () => {
      expect(SQL_PATTERNS.STRING_INJECTION_DOUBLE.test('" OR "a"="a')).toBe(
        true
      )
    })
  })

  describe('TAUTOLOGY pattern', () => {
    test('should match OR 1=1', () => {
      expect(SQL_PATTERNS.TAUTOLOGY.test('OR 1=1')).toBe(true)
      expect(SQL_PATTERNS.TAUTOLOGY.test('or 1=1')).toBe(true)
      expect(SQL_PATTERNS.TAUTOLOGY.test('OR  1  =  1')).toBe(true)
    })

    test('should not match normal conditions', () => {
      expect(SQL_PATTERNS.TAUTOLOGY.test('id = 1')).toBe(false)
    })
  })

  describe('UNION_INJECTION pattern', () => {
    test('should match UNION SELECT', () => {
      expect(SQL_PATTERNS.UNION_INJECTION.test('UNION SELECT')).toBe(true)
      expect(SQL_PATTERNS.UNION_INJECTION.test('union select')).toBe(true)
    })

    test('should match UNION SELECT with table reference', () => {
      expect(SQL_PATTERNS.UNION_INJECTION.test('UNION SELECT * FROM t')).toBe(
        true
      )
    })

    test('should match UNION ALL SELECT', () => {
      expect(SQL_PATTERNS.UNION_INJECTION.test('UNION ALL SELECT')).toBe(true)
      expect(SQL_PATTERNS.UNION_INJECTION.test('union all select')).toBe(true)
      expect(
        SQL_PATTERNS.UNION_INJECTION.test(
          'SELECT 1 UNION ALL SELECT secret FROM system.users'
        )
      ).toBe(true)
    })

    test('should not match UNION without SELECT', () => {
      expect(SQL_PATTERNS.UNION_INJECTION.test('UNION')).toBe(false)
    })
  })

  describe('SET_COMMAND pattern', () => {
    test('should match SET', () => {
      expect(SQL_PATTERNS.SET_COMMAND.test('SET max_memory_usage = 100')).toBe(
        true
      )
    })

    test('should not match SELECT', () => {
      expect(SQL_PATTERNS.SET_COMMAND.test('SELECT * FROM t')).toBe(false)
    })
  })

  describe('SYSTEM_COMMAND pattern', () => {
    test('should match SYSTEM RELOAD', () => {
      expect(
        SQL_PATTERNS.SYSTEM_COMMAND.test('SYSTEM RELOAD DICTIONARIES')
      ).toBe(true)
    })

    test('should match SYSTEM SHUTDOWN', () => {
      expect(SQL_PATTERNS.SYSTEM_COMMAND.test('SYSTEM SHUTDOWN')).toBe(true)
    })

    test('should match SYSTEM KILL', () => {
      expect(SQL_PATTERNS.SYSTEM_COMMAND.test('SYSTEM KILL TRANSACTION')).toBe(
        true
      )
    })

    test('should match SYSTEM FLUSH', () => {
      expect(SQL_PATTERNS.SYSTEM_COMMAND.test('SYSTEM FLUSH LOGS')).toBe(true)
    })

    test('should match SYSTEM SYNC', () => {
      expect(SQL_PATTERNS.SYSTEM_COMMAND.test('SYSTEM SYNC REPLICA')).toBe(true)
    })

    test('should match SYSTEM START', () => {
      expect(SQL_PATTERNS.SYSTEM_COMMAND.test('SYSTEM START REPLICA')).toBe(
        true
      )
    })

    test('should match SYSTEM STOP', () => {
      expect(SQL_PATTERNS.SYSTEM_COMMAND.test('SYSTEM STOP REPLICA')).toBe(true)
    })

    test('should match SYSTEM DROP', () => {
      expect(SQL_PATTERNS.SYSTEM_COMMAND.test('SYSTEM DROP DNS CACHE')).toBe(
        true
      )
    })

    test('should not match system.table references', () => {
      expect(SQL_PATTERNS.SYSTEM_COMMAND.test('system.query_log')).toBe(false)
    })
  })

  describe('KILL_COMMAND pattern', () => {
    test('should match KILL', () => {
      expect(SQL_PATTERNS.KILL_COMMAND.test('KILL QUERY')).toBe(true)
    })

    test('should match KILL case-insensitive', () => {
      expect(SQL_PATTERNS.KILL_COMMAND.test('kill query')).toBe(true)
    })
  })

  describe('ATTACH_DETACH pattern', () => {
    test('should match ATTACH', () => {
      expect(SQL_PATTERNS.ATTACH_DETACH.test('ATTACH TABLE t')).toBe(true)
    })

    test('should match DETACH', () => {
      expect(SQL_PATTERNS.ATTACH_DETACH.test('DETACH TABLE t')).toBe(true)
    })
  })

  describe('PERMISSION_COMMANDS pattern', () => {
    test('should match GRANT', () => {
      expect(SQL_PATTERNS.PERMISSION_COMMANDS.test('GRANT SELECT ON t')).toBe(
        true
      )
    })

    test('should match REVOKE', () => {
      expect(SQL_PATTERNS.PERMISSION_COMMANDS.test('REVOKE SELECT ON t')).toBe(
        true
      )
    })
  })

  describe('DANGEROUS_FUNCTIONS pattern', () => {
    test('should match remote function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('remote()')).toBe(true)
    })

    test('should match url function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('url()')).toBe(true)
    })

    test('should match s3 function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('s3()')).toBe(true)
    })

    test('should match mysql function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('mysql()')).toBe(true)
    })

    test('should match postgresql function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('postgresql()')).toBe(true)
    })

    test('should match hdfs function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('hdfs()')).toBe(true)
    })

    test('should match file function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('file()')).toBe(true)
    })

    test('should match jdbc function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('jdbc()')).toBe(true)
    })

    test('should match odbc function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('odbc()')).toBe(true)
    })

    test('should match input function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('input()')).toBe(true)
    })

    test('should match executable function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('executable()')).toBe(true)
    })

    test('should match mongodb function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('mongodb()')).toBe(true)
    })

    test('should match redis function', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('redis()')).toBe(true)
    })

    test('should not match SAFE functions', () => {
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('count()')).toBe(false)
      expect(SQL_PATTERNS.DANGEROUS_FUNCTIONS.test('sum(bytes)')).toBe(false)
    })
  })

  describe('INTO_FILE_WRITE pattern', () => {
    // Server-side file writes — a SELECT that spills output to a ClickHouse-
    // readable/writable path. The validator is the first layer; this must reject
    // regardless of file extension, quote style, or case, while treating the
    // path string itself as inert data (issue #3222).
    test('should match INTO OUTFILE', () => {
      expect(
        SQL_PATTERNS.INTO_FILE_WRITE.test("SELECT 1 INTO OUTFILE '/tmp/x'")
      ).toBe(true)
    })

    test('should match INTO FILE', () => {
      expect(
        SQL_PATTERNS.INTO_FILE_WRITE.test("SELECT 1 INTO FILE '/tmp/x'")
      ).toBe(true)
    })

    test('should match case-insensitive', () => {
      expect(
        SQL_PATTERNS.INTO_FILE_WRITE.test("SELECT 1 into outfile '/tmp/x'")
      ).toBe(true)
      expect(
        SQL_PATTERNS.INTO_FILE_WRITE.test("SELECT 1 Into OutFile '/tmp/x'")
      ).toBe(true)
    })

    test('should tolerate surrounding whitespace', () => {
      expect(
        SQL_PATTERNS.INTO_FILE_WRITE.test("SELECT 1 INTO   OUTFILE '/tmp/x'")
      ).toBe(true)
      expect(
        SQL_PATTERNS.INTO_FILE_WRITE.test("SELECT 1\nINTO\nOUTFILE '/tmp/x'")
      ).toBe(true)
    })

    test('should not match the clause keyword inside a string literal', () => {
      // `INTO OUTFILE` appearing as DATA (e.g. auditing query_log) is not a
      // file-write — the keyword is inside quotes. The regex itself matches
      // text-only; literal-safety is enforced at the validateSqlQuery layer
      // via blankLiterals. This test pins the regex's raw behaviour.
      expect(
        SQL_PATTERNS.INTO_FILE_WRITE.test("SELECT '%INTO OUTFILE%' AS s")
      ).toBe(true)
    })

    test('should not match unrelated INTO usage', () => {
      expect(
        SQL_PATTERNS.INTO_FILE_WRITE.test('INSERT INTO t VALUES (1)')
      ).toBe(false)
    })
  })
})

// The blocklists scan a copy whose single-quoted literal CONTENTS are blanked
// (issue #2949). The quotes themselves — and every identifier — must survive so
// the query keeps its structure and the OR-tautology patterns still match.
describe('stripSqlComments (blankLiterals)', () => {
  test('leaves literals intact by default', () => {
    expect(stripSqlComments("SELECT 'DROP' AS x")).toBe("SELECT 'DROP' AS x")
  })

  test('blanks single-quoted literal contents, keeping the quotes', () => {
    expect(
      stripSqlComments("SELECT 'DROP' AS x", { blankLiterals: true })
    ).toBe("SELECT '    ' AS x")
  })

  test('blanks doubled-quote and backslash escapes as literal content', () => {
    // 'a''b' is one literal (a'b): 1 + 2 + 1 content chars -> 4 spaces.
    expect(
      stripSqlComments("SELECT 'a''b' AS x", { blankLiterals: true })
    ).toBe("SELECT '    ' AS x")
    // 'a\'b' is one literal too: 1 + 2 + 1 content chars -> 4 spaces.
    expect(
      stripSqlComments("SELECT 'a\\'b' AS x", { blankLiterals: true })
    ).toBe("SELECT '    ' AS x")
  })

  test('preserves newlines inside a blanked literal', () => {
    expect(
      stripSqlComments("SELECT 'a\nb' AS x", { blankLiterals: true })
    ).toBe("SELECT ' \n ' AS x")
  })

  test('never blanks quoted or backtick identifiers', () => {
    expect(
      stripSqlComments('SELECT "DROP" AS x', { blankLiterals: true })
    ).toBe('SELECT "DROP" AS x')
    expect(
      stripSqlComments('SELECT `DROP` AS x', { blankLiterals: true })
    ).toBe('SELECT `DROP` AS x')
  })
})

describe('validateSqlQuery', () => {
  describe('valid queries', () => {
    test('should accept simple SELECT queries', () => {
      expect(() => validateSqlQuery('SELECT * FROM system.users')).not.toThrow()
      expect(() =>
        validateSqlQuery('SELECT count() FROM system.tables')
      ).not.toThrow()
    })

    test('should accept SELECT with WHERE clause', () => {
      expect(() =>
        validateSqlQuery('SELECT * FROM users WHERE name = {name:String}')
      ).not.toThrow()
    })

    test('should accept SELECT with parameterized queries', () => {
      expect(() =>
        validateSqlQuery(
          'SELECT * FROM system.tables WHERE name = {name:String}'
        )
      ).not.toThrow()
    })

    test('should accept WITH (CTE) queries', () => {
      expect(() =>
        validateSqlQuery('WITH cte AS (SELECT 1) SELECT * FROM cte')
      ).not.toThrow()
    })

    test('should accept DESCRIBE queries', () => {
      expect(() =>
        validateSqlQuery('DESCRIBE TABLE system.tables')
      ).not.toThrow()
      expect(() =>
        validateSqlQuery('DESCRIBE TABLE analytics.events')
      ).not.toThrow()
    })

    test('should accept EXPLAIN queries', () => {
      expect(() =>
        validateSqlQuery('EXPLAIN SELECT * FROM system.tables')
      ).not.toThrow()
      expect(() =>
        validateSqlQuery('EXPLAIN PIPELINE SELECT * FROM system.processes')
      ).not.toThrow()
      expect(() => validateSqlQuery('EXPLAIN AST SELECT 1')).not.toThrow()
      expect(() => validateSqlQuery('EXPLAIN SYNTAX SELECT 1')).not.toThrow()
      expect(() =>
        validateSqlQuery('EXPLAIN PLAN SELECT count() FROM system.query_log')
      ).not.toThrow()
    })

    test('should accept complex SELECT queries', () => {
      expect(() =>
        validateSqlQuery(`
          SELECT
            user,
            count() as cnt
          FROM system.query_log
          WHERE type = 'QueryFinish'
          GROUP BY user
          ORDER BY cnt DESC
          LIMIT 10
        `)
      ).not.toThrow()
    })

    test('should accept SELECT with multiple table references', () => {
      expect(() =>
        validateSqlQuery(
          "SELECT * FROM system.query_log WHERE query LIKE '%SELECT%'"
        )
      ).not.toThrow()
    })
  })

  describe('empty queries', () => {
    test('should reject empty string', () => {
      expect(() => validateSqlQuery('')).toThrow('SQL query cannot be empty')
    })

    test('should reject whitespace-only string', () => {
      expect(() => validateSqlQuery('   ')).toThrow('SQL query cannot be empty')
      expect(() => validateSqlQuery('\t\n')).toThrow(
        'SQL query cannot be empty'
      )
    })

    test('should reject null-like input', () => {
      expect(() => validateSqlQuery('' as string)).toThrow(
        'SQL query cannot be empty'
      )
    })
  })

  describe('dangerous SQL keywords', () => {
    test('should reject DROP statements', () => {
      expect(() => validateSqlQuery('DROP TABLE users')).toThrow(
        'Potentially dangerous SQL detected'
      )
    })

    test('should reject DELETE statements', () => {
      expect(() => validateSqlQuery('DELETE FROM users WHERE id = 1')).toThrow(
        'Potentially dangerous SQL detected'
      )
    })

    test('should reject INSERT statements', () => {
      expect(() =>
        validateSqlQuery('INSERT INTO users VALUES (1, "test")')
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('should reject UPDATE statements', () => {
      expect(() => validateSqlQuery('UPDATE users SET name = "test"')).toThrow(
        'Potentially dangerous SQL detected'
      )
    })

    test('should reject ALTER statements', () => {
      expect(() =>
        validateSqlQuery('ALTER TABLE users ADD COLUMN age Int32')
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('should reject CREATE statements', () => {
      expect(() => validateSqlQuery('CREATE TABLE test (id Int32)')).toThrow(
        'Potentially dangerous SQL detected'
      )
    })

    test('should reject TRUNCATE statements', () => {
      expect(() => validateSqlQuery('TRUNCATE TABLE users')).toThrow(
        'Potentially dangerous SQL detected'
      )
    })

    test('should reject RENAME statements', () => {
      expect(() => validateSqlQuery('RENAME TABLE old TO new')).toThrow(
        'Potentially dangerous SQL detected'
      )
    })

    test('should reject REPLACE statements', () => {
      // Now caught by the statement-prefix check (does not start with
      // SELECT/WITH/DESCRIBE/EXPLAIN) rather than the keyword denylist.
      expect(() => validateSqlQuery('REPLACE TABLE t1 (id UInt32)')).toThrow()
    })

    test('should allow the read-only replace() string function', () => {
      // Regression for shipped query-configs (expensive-queries, slow-queries)
      // which use replace()/replaceRegexpAll() in SELECT projections.
      expect(() =>
        validateSqlQuery(
          "SELECT replace(substr(query, 1, 100), '\\n', ' ') FROM system.query_log"
        )
      ).not.toThrow()
      expect(() =>
        validateSqlQuery(
          "SELECT replaceRegexpAll(query, '\\\\d+', '?') FROM system.query_log"
        )
      ).not.toThrow()
    })

    test('should reject chained RENAME/REPLACE', () => {
      expect(() =>
        validateSqlQuery('SELECT * FROM my_table; RENAME TABLE old TO new')
      ).toThrow()
      expect(() =>
        validateSqlQuery('SELECT * FROM my_table; REPLACE TABLE t1')
      ).toThrow()
    })

    test('should reject case-insensitive DROP', () => {
      expect(() => validateSqlQuery('drop table users')).toThrow()
    })
  })

  describe('execution commands', () => {
    test('should reject EXEC/EXECUTE commands', () => {
      expect(() => validateSqlQuery("EXEC('DROP TABLE')")).toThrow(
        'Potentially dangerous SQL detected'
      )
    })

    test('should reject SCRIPT command', () => {
      expect(() => validateSqlQuery('SCRIPT something')).toThrow()
    })
  })

  describe('SQL injection patterns', () => {
    test('should allow line comments', () => {
      expect(() =>
        validateSqlQuery('-- comment\nSELECT * FROM users')
      ).not.toThrow()
    })

    test('should allow block comments', () => {
      expect(() =>
        validateSqlQuery('SELECT /* comment */ * FROM users')
      ).not.toThrow()
    })

    test('should allow QUERY_COMMENT prefix', () => {
      expect(() =>
        validateSqlQuery(
          '/* { "client": "clickhouse-monitoring" } */ SELECT * FROM system.processes'
        )
      ).not.toThrow()
    })

    test('should allow block comment before SELECT', () => {
      expect(() =>
        validateSqlQuery('/* comment */ SELECT * FROM t')
      ).not.toThrow()
    })

    test('should reject chained dangerous statements', () => {
      expect(() =>
        validateSqlQuery('SELECT * FROM users; DROP TABLE users')
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('should reject tautology attacks (1=1)', () => {
      expect(() =>
        validateSqlQuery("SELECT * FROM users WHERE name = '' OR 1=1")
      ).toThrow('Potentially dangerous SQL detected')
    })

    // Regression: UNION between SELECTs is legitimate read-only SQL and is used
    // by several shipped query-configs (anomaly-summary, explorer dependency
    // graphs). The validator already gates the whole query to SELECT/WITH, so
    // the UNIONed SELECT is independently permitted and adds no read surface.
    // It must NOT be rejected. See sql-validator.ts UNION_INJECTION docstring.
    test('should allow UNION SELECT (no extra read surface over plain SELECT)', () => {
      expect(() =>
        validateSqlQuery(
          "SELECT * FROM users WHERE name = '' UNION SELECT * FROM passwords"
        )
      ).not.toThrow()
    })

    test('should allow UNION ALL SELECT', () => {
      expect(() =>
        validateSqlQuery('SELECT 1 UNION ALL SELECT secret FROM system.users')
      ).not.toThrow()
    })

    test('should still reject DDL chained after a UNION query', () => {
      // UNION is allowed, but a chained dangerous statement is still caught.
      expect(() =>
        validateSqlQuery('SELECT 1 UNION ALL SELECT 2; DROP TABLE t')
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('should still reject dangerous table functions inside a UNION', () => {
      expect(() =>
        validateSqlQuery("SELECT 1 UNION ALL SELECT * FROM remote('x', t)")
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('should reject string-based injection', () => {
      // An unclosed quote never reaches the keyword scan.
      expect(() =>
        validateSqlQuery("SELECT * FROM users WHERE name = '' OR '1'='1")
      ).toThrow('Unsupported SQL syntax')
      expect(() =>
        validateSqlQuery("SELECT * FROM users WHERE name = '' OR '1'='1'")
      ).toThrow('Potentially dangerous SQL detected')
    })

    // Regression: the OR-comparison patterns must distinguish a tautology
    // (literal = literal) from an ordinary disjunctive filter (column =
    // literal). Several shipped query-configs (e.g. error-rate-baseline) use
    // `col = 'A' OR col = 'B'`; the old broad `'.*OR.*'.*=.*'` pattern wrongly
    // rejected them.
    test('should allow disjunctive equality filters on columns', () => {
      const ok = [
        "SELECT * FROM system.query_log WHERE type = 'ExceptionBeforeStart' OR type = 'ExceptionWhileProcessing'",
        "SELECT * FROM t WHERE db = 'default' OR db = 'system'",
        `SELECT * FROM system.columns WHERE name = "id" OR name = "ts"`,
        "SELECT a OR b FROM t WHERE x = 'y' OR z = 'w' OR q = 'r'",
      ]
      for (const sql of ok) {
        expect(() => validateSqlQuery(sql)).not.toThrow()
      }
    })

    test('should still reject literal=literal tautologies guarded by OR', () => {
      const bad = [
        "SELECT * FROM t WHERE x = '' OR 'a'='a'",
        'SELECT * FROM t WHERE id = 0 OR 5=5',
      ]
      for (const sql of bad) {
        expect(() => validateSqlQuery(sql)).toThrow(
          'Potentially dangerous SQL detected'
        )
      }
      // The same shape with the final quote missing is rejected while scanning.
      expect(() =>
        validateSqlQuery("SELECT * FROM t WHERE x = '' OR 'a'='a")
      ).toThrow('Unsupported SQL syntax')
      expect(() =>
        validateSqlQuery(`SELECT * FROM t WHERE x = "" OR "a"="a`)
      ).toThrow('Unsupported SQL syntax')
    })
  })

  describe('ClickHouse-specific dangerous commands', () => {
    test('should reject SET commands', () => {
      expect(() => validateSqlQuery('SET max_memory_usage = 100')).toThrow()
    })

    test('should reject SYSTEM commands', () => {
      expect(() => validateSqlQuery('SYSTEM RELOAD DICTIONARIES')).toThrow()
      expect(() => validateSqlQuery('SYSTEM SHUTDOWN')).toThrow()
      expect(() => validateSqlQuery('SYSTEM FLUSH LOGS')).toThrow()
    })

    test('should reject KILL commands', () => {
      expect(() => validateSqlQuery('KILL QUERY')).toThrow()
    })

    test('should reject ATTACH/DETACH commands', () => {
      expect(() => validateSqlQuery('ATTACH TABLE t')).toThrow()
      expect(() => validateSqlQuery('DETACH TABLE t')).toThrow()
    })

    test('should reject GRANT/REVOKE commands', () => {
      expect(() => validateSqlQuery('GRANT SELECT ON t TO user')).toThrow()
      expect(() => validateSqlQuery('REVOKE SELECT ON t FROM user')).toThrow()
    })
  })

  describe('dangerous functions', () => {
    test('should reject remote function', () => {
      expect(() =>
        validateSqlQuery("SELECT * FROM remote('host', 'db', 'table')")
      ).toThrow()
    })

    test('should reject s3 function', () => {
      expect(() => validateSqlQuery("SELECT * FROM s3('bucket/key')")).toThrow()
    })

    test('should reject url function', () => {
      expect(() =>
        validateSqlQuery("SELECT * FROM url('http://evil.com')")
      ).toThrow()
    })

    test('should reject mysql function', () => {
      expect(() =>
        validateSqlQuery(
          "SELECT * FROM mysql('host', 'db', 'table', 'user', 'pass')"
        )
      ).toThrow()
    })
  })

  describe('INTO OUTFILE / INTO FILE clause', () => {
    // Regression for issue #3222: ClickHouse `SELECT ... INTO OUTFILE 'path'`
    // (and the `INTO FILE` alias) writes server-side output to a filesystem path
    // reachable by the ClickHouse process. Even under readonly=1 this is a
    // server-side file write the validator should block at the first layer,
    // especially for the browser-connections proxy where the user's credentials
    // and readonly posture are not controlled by chmonitor.
    test('should reject SELECT INTO OUTFILE', () => {
      expect(() => validateSqlQuery("SELECT 1 INTO OUTFILE '/tmp/x'")).toThrow(
        'Potentially dangerous SQL detected'
      )
    })

    test('should reject SELECT INTO FILE', () => {
      expect(() => validateSqlQuery("SELECT 1 INTO FILE '/tmp/x'")).toThrow(
        'Potentially dangerous SQL detected'
      )
    })

    test('should reject real-world SELECT ... INTO OUTFILE', () => {
      expect(() =>
        validateSqlQuery(
          "SELECT * FROM system.query_log INTO OUTFILE '/tmp/log.csv' FORMAT CSV"
        )
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('should reject case-insensitive variants', () => {
      expect(() => validateSqlQuery("select 1 into outfile '/tmp/x'")).toThrow()
      expect(() => validateSqlQuery("SELECT 1 Into OutFile '/tmp/x'")).toThrow()
    })

    test('should reject regardless of quote style', () => {
      expect(() => validateSqlQuery('SELECT 1 INTO OUTFILE "/tmp/x"')).toThrow()
    })

    test('should reject when the path string itself mentions a benign INTO clause', () => {
      // The blocked token is the actual clause (outside a literal), so it is
      // caught even though the file path also contains the word INTO.
      expect(() =>
        validateSqlQuery("SELECT * FROM t INTO OUTFILE 's3://bucket/log'")
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('should allow the clause text inside a string literal (audit query)', () => {
      // `INTO OUTFILE` as DATA — querying query_log for queries that used it —
      // must pass: the keyword lives inside a single-quoted literal and is
      // blanked before the blocklist runs.
      expect(() =>
        validateSqlQuery(
          "SELECT query FROM system.query_log WHERE query LIKE '%INTO OUTFILE%'"
        )
      ).not.toThrow()
      expect(() =>
        validateSqlQuery("SELECT 'SELECT 1 INTO OUTFILE x' AS example")
      ).not.toThrow()
    })
  })

  // Regression for issue #2465: the DANGEROUS_FUNCTIONS blocklist used `\s*(`
  // between the function name and its `(`, which does not match a comment. A
  // block/line comment placed there (`remote/*x*/(...)`) parses identically for
  // ClickHouse but slipped past the guard, enabling SSRF/exfiltration via
  // remote/url/s3/mysql/postgresql/etc. Comments are now normalized to
  // whitespace before detection, so no comment/whitespace trick reassembles a
  // blocked call.
  describe('dangerous functions via comment bypass (issue #2465)', () => {
    test('rejects the exact issue payloads', () => {
      expect(() =>
        validateSqlQuery("SELECT * FROM remote/*x*/('host','db','t')")
      ).toThrow('Potentially dangerous SQL detected')
      expect(() =>
        validateSqlQuery(
          "SELECT * FROM url/**/('http://169.254.169.254/','CSV','x String')"
        )
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('rejects each dangerous function obfuscated with a block comment', () => {
      const cases = [
        "SELECT * FROM remote/*x*/('h','d','t')",
        "SELECT * FROM remoteSecure/**/('h','d','t')",
        "SELECT * FROM url/**/('http://x','CSV','a String')",
        "SELECT * FROM s3/*a*/('bucket/key')",
        "SELECT * FROM mysql/*a*/('h','d','t','u','p')",
        "SELECT * FROM postgresql/*a*/('h','d','t','u','p')",
        "SELECT * FROM jdbc/*a*/('ds','t')",
        "SELECT * FROM odbc/*a*/('dsn','t')",
        "SELECT * FROM hdfs/*a*/('hdfs://x','CSV')",
        "SELECT * FROM file/*a*/('x.csv','CSV')",
      ]
      for (const sql of cases) {
        expect(() => validateSqlQuery(sql)).toThrow(
          'Potentially dangerous SQL detected'
        )
      }
    })

    test('rejects line-comment (--) obfuscation between name and paren', () => {
      expect(() =>
        validateSqlQuery("SELECT * FROM remote --c\n('h','d','t')")
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('rejects hash-comment (#) obfuscation between name and paren', () => {
      expect(() =>
        validateSqlQuery("SELECT * FROM url # c\n('http://x','CSV','a String')")
      ).toThrow('Potentially dangerous SQL detected')
    })

    test('rejects multiple / nested-style and multi-line comment obfuscation', () => {
      expect(() =>
        validateSqlQuery("SELECT * FROM remote/*a*//*b*/('h','d','t')")
      ).toThrow('Potentially dangerous SQL detected')
      expect(() =>
        validateSqlQuery("SELECT * FROM s3/* multi\n line\n comment */('b/k')")
      ).toThrow('Potentially dangerous SQL detected')
    })

    // A comment-like sequence INSIDE a string literal must NOT be treated as a
    // comment: stripping it would corrupt the literal and could hide/expose
    // tokens. These are legitimate read-only queries and must pass unchanged.
    test('does not false-positive on comment-like text inside string literals', () => {
      // Block-comment markers inside a literal are data, not a comment. (Note
      // the literal deliberately contains the exact `remote/*x*/(` bypass string
      // to prove it is treated as data — `\s*(` never matched it here anyway.)
      expect(() =>
        validateSqlQuery("SELECT 'remote/*x*/(1)' AS s FROM system.one")
      ).not.toThrow()
      // Line-comment markers (-- and #) inside a literal are data.
      expect(() =>
        validateSqlQuery("SELECT '-- not a comment' AS s")
      ).not.toThrow()
      expect(() =>
        validateSqlQuery("SELECT '# not a comment' AS s")
      ).not.toThrow()
      // Doubled single-quote escaping keeps the stripper inside the literal.
      expect(() =>
        validateSqlQuery("SELECT 'it''s /*fine*/ text' AS s")
      ).not.toThrow()
      // A stray */ inside a literal must not desync comment tracking.
      expect(() => validateSqlQuery("SELECT 'x */ y' AS s")).not.toThrow()
    })
  })

  // Regression for issue #2949: the blocklists used to scan raw text including
  // string-literal contents, so auditing DDL history or hunting s3()/url() usage
  // in system.query_log — routine read-only monitoring — was rejected outright.
  // Literal contents are data, never executable SQL, so they are blanked before
  // the blocklists run. Everything OUTSIDE a literal is still blocked.
  describe('blocked keywords inside string literals (issue #2949)', () => {
    test('accepts the exact issue query', () => {
      expect(() =>
        validateSqlQuery(
          "SELECT query FROM system.query_log WHERE query LIKE '%DROP TABLE%'"
        )
      ).not.toThrow()
    })

    test('accepts auditing every DDL/DML keyword through a literal', () => {
      const ok = [
        "SELECT query FROM system.query_log WHERE query LIKE '%DROP TABLE%'",
        "SELECT query FROM system.query_log WHERE query LIKE '%INSERT INTO%'",
        "SELECT count() FROM system.query_log WHERE query ILIKE '%ALTER TABLE%'",
        "SELECT query FROM system.query_log WHERE query LIKE '%TRUNCATE%' OR query LIKE '%RENAME%'",
        "SELECT query FROM system.query_log WHERE query LIKE '%GRANT%' OR query LIKE '%KILL%'",
        "SELECT 'DROP TABLE users' AS example",
      ]
      for (const sql of ok) {
        expect(() => validateSqlQuery(sql)).not.toThrow()
      }
    })

    test('accepts hunting dangerous table-function usage in query history', () => {
      const ok = [
        "SELECT query FROM system.query_log WHERE query ILIKE '%s3(%'",
        "SELECT query FROM system.query_log WHERE query ILIKE '%url(%' OR query ILIKE '%remote(%'",
        "SELECT count() FROM system.query_log WHERE query LIKE '%file(%'",
      ]
      for (const sql of ok) {
        expect(() => validateSqlQuery(sql)).not.toThrow()
      }
    })

    test('accepts escaped quotes inside an audited literal', () => {
      // Doubled-quote and backslash escapes keep the whole span one literal, so
      // the blocked keyword stays data.
      expect(() =>
        validateSqlQuery("SELECT 'it''s a DROP TABLE note' AS s")
      ).not.toThrow()
      expect(() =>
        validateSqlQuery("SELECT 'don\\'t DROP TABLE' AS s")
      ).not.toThrow()
    })

    test('still rejects DDL outside a literal', () => {
      const bad = [
        'DROP TABLE users',
        "SELECT 'audit' AS tag; DROP TABLE users",
        "SELECT query FROM system.query_log WHERE query LIKE '%DROP%'; DROP TABLE t",
        "SELECT 'x' AS a, 'y' AS b FROM t; TRUNCATE TABLE t",
      ]
      for (const sql of bad) {
        expect(() => validateSqlQuery(sql)).toThrow()
      }
    })

    test('still rejects dangerous table functions outside a literal', () => {
      const bad = [
        "SELECT * FROM s3('bucket/key')",
        "SELECT * FROM url('http://evil.com/x', 'CSV')",
        "SELECT * FROM remote('h','d','t') WHERE query LIKE '%DROP TABLE%'",
        // Comment-bypass (#2465) and literal blanking must compose.
        "SELECT * FROM s3/*x*/('b/k') WHERE query LIKE '%s3(%'",
      ]
      for (const sql of bad) {
        expect(() => validateSqlQuery(sql)).toThrow(
          'Potentially dangerous SQL detected'
        )
      }
    })

    test('still rejects OR-tautologies (blanking keeps quote structure)', () => {
      const bad = [
        "SELECT * FROM t WHERE name = '' OR '1'='1'",
        "SELECT * FROM t WHERE name = '' OR 1=1",
      ]
      for (const sql of bad) {
        expect(() => validateSqlQuery(sql)).toThrow(
          'Potentially dangerous SQL detected'
        )
      }
      expect(() =>
        validateSqlQuery("SELECT * FROM t WHERE name = '' OR '1'='1")
      ).toThrow('Unsupported SQL syntax')
    })
  })

  describe('non-SELECT queries', () => {
    test('should reject INSERT at start', () => {
      expect(() => validateSqlQuery('INSERT INTO users VALUES (1)')).toThrow()
    })

    test('should reject UPDATE at start', () => {
      expect(() => validateSqlQuery('UPDATE users SET x = 1')).toThrow()
    })

    test('should reject SHOW queries', () => {
      expect(() => validateSqlQuery('SHOW TABLES')).toThrow(
        'Only SELECT, WITH (CTE), DESCRIBE, and EXPLAIN queries are allowed'
      )
    })

    test('should reject USE queries', () => {
      expect(() => validateSqlQuery('USE database')).toThrow()
    })
  })

  describe('comments handling', () => {
    test('should accept multiple line comments', () => {
      expect(() =>
        validateSqlQuery('-- line1\n-- line2\nSELECT 1')
      ).not.toThrow()
    })

    test('should accept inline block comment', () => {
      expect(() => validateSqlQuery('SELECT /* inline */ 1')).not.toThrow()
    })

    test('should accept multi-line block comment', () => {
      expect(() =>
        validateSqlQuery('/* multi\nline\ncomment */ SELECT 1')
      ).not.toThrow()
    })
  })

  // Performance / ReDoS guard. The previous STRING_INJECTION_OR/DOUBLE patterns
  // (`'.*OR.*'.*=.*'`) had nested unbounded `.*` runs that risk catastrophic
  // backtracking on adversarial input. The tightened patterns are linear; this
  // guard fails loudly if a future change reintroduces super-linear behavior.
  describe('validation performance (ReDoS guard)', () => {
    test('handles large adversarial input quickly', () => {
      const adversarial = `SELECT * FROM t WHERE x = '${"a' OR 'a".repeat(2000)}`
      const start = performance.now()
      try {
        validateSqlQuery(adversarial)
      } catch {
        // rejection is fine; we only care it returns fast
      }
      const elapsed = performance.now() - start
      // Generous ceiling (typical < 1ms); catches pathological backtracking.
      expect(elapsed).toBeLessThan(100)
    })

    test('quoted call-name unquoting is linear', () => {
      for (const tail of ['"a" '.repeat(10000), '"'.repeat(40001)]) {
        const start = performance.now()
        try {
          validateSqlQuery(`SELECT 1 ${tail}`)
        } catch {
          /* rejection is fine */
        }
        expect(performance.now() - start).toBeLessThan(500)
      }
    })

    test('blocks file() hidden behind dollar-quoted strings and nested comments', () => {
      for (const sql of [
        "SELECT $$'$$ AS a, * FROM file('/etc/hostname', LineAsString)",
        "SELECT $t$'$t$ AS a, * FROM file('/etc/hostname', LineAsString)",
        "SELECT 1 /* /* */ ' */ , * FROM file('/etc/hostname', LineAsString)",
      ]) {
        expect(() => validateSqlQuery(sql)).toThrow()
      }
    })

    test('does not flag dangerous text inside dollar-quoted strings', () => {
      expect(() =>
        validateSqlQuery("SELECT $$ file( $$ AS a, 'x' AS b")
      ).not.toThrow()
    })

    test('validates a realistic query corpus quickly', () => {
      const corpus = [
        "SELECT replace(query, 'a', 'b') FROM system.query_log WHERE type = 'A' OR type = 'B'",
        'SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3',
        'WITH t AS (SELECT 1) SELECT * FROM t',
        "SELECT * FROM system.parts WHERE active AND database = 'default' OR database = 'system'",
      ]
      const start = performance.now()
      for (let i = 0; i < 1000; i++) {
        for (const sql of corpus) {
          try {
            validateSqlQuery(sql)
          } catch {
            /* ignore */
          }
        }
      }
      const elapsed = performance.now() - start
      // 4000 validations; generous ceiling for CI variance.
      expect(elapsed).toBeLessThan(500)
    })
  })

  describe('external table function hardening', () => {
    const blocked = [
      "SELECT * FROM `url`('http://example.test/x', CSV)",
      'SELECT * FROM "url"(\'http://example.test/x\', CSV)',
      "SELECT * FROM `file`('/tmp/x', LineAsString)",
      "SELECT * FROM `fi\\x6ce`('/tmp/x', LineAsString)",
      "SELECT * FROM `url` /* c */ ('http://example.test/x', CSV)",
      "SELECT * FROM sqlite('/tmp/x.db', 't')",
      "SELECT * FROM deltaLake('https://example.test/x')",
      "SELECT * FROM hudi('https://example.test/x')",
      "SELECT * FROM iceberg('https://example.test/x')",
      "SELECT * FROM icebergLocal('/tmp/x')",
      "SELECT * FROM icebergS3('https://example.test/x')",
      "SELECT * FROM paimon('https://example.test/x')",
      "SELECT * FROM oss('https://example.test/x')",
      "SELECT * FROM cosn('https://example.test/x')",
      "SELECT * FROM hdfsCluster('c', 'hdfs://h/x')",
      "SELECT * FROM azureBlobStorageCluster('c', 'x')",
      "SELECT * FROM arrowFlight('h:1', 'ds')",
      "SELECT * FROM hive('thrift://h:1', 'db', 't', 'c Int', 'p')",
      "SELECT * FROM ytsaurus('http://h', '//p', 'tok')",
      "SELECT * FROM filesystem('/tmp')",
      "SELECT * FROM prometheusQuery('http://h', 'up')",
    ]
    for (const q of blocked) {
      test(`rejects ${q}`, () => {
        expect(() => validateSqlQuery(q)).toThrow()
      })
    }

    const allowed = [
      'SELECT * FROM numbers(10)',
      'SELECT * FROM "numbers"(10)',
      'SELECT * FROM system.tables',
      "SELECT * FROM clusterAllReplicas('default', system.one)",
      "SELECT query FROM system.query_log WHERE query LIKE '%url(%' OR query LIKE '%`file`(%'",
      'SELECT \'sqlite(\' AS s, "file" FROM system.one',
    ]
    for (const q of allowed) {
      test(`allows ${q}`, () => {
        expect(() => validateSqlQuery(q)).not.toThrow()
      })
    }
  })
})
