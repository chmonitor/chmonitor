/**
 * SQL Validators
 *
 * Validation utilities for SQL queries to prevent injection attacks.
 *
 * @module @chm/sql-builder/sql-validator
 */

/**
 * SQL injection patterns to detect and prevent
 *
 * These patterns are used to identify potentially dangerous SQL operations.
 * The validator allows SELECT queries, WITH (CTE) clauses, DESCRIBE, and EXPLAIN commands.
 *
 * @constant
 * @readonly
 */
export const SQL_PATTERNS = {
  /**
   * Dangerous SQL keywords that modify data or schema
   *
   * Note: `REPLACE` is intentionally NOT listed here. ClickHouse exposes a
   * read-only `replace()` / `replaceRegexpAll()` string function, and the bare
   * `replace(` call collides with a `\bREPLACE\b` keyword match. The dangerous
   * DDL forms are still blocked: statement-level `REPLACE TABLE` fails the
   * "must start with SELECT/WITH/DESCRIBE/EXPLAIN" check, `CREATE OR REPLACE`
   * is caught by `CREATE`, and chained `; REPLACE` is caught by
   * {@link SQL_PATTERNS.CHAINED_DANGEROUS}.
   */
  DANGEROUS_KEYWORDS:
    /\b(DROP|DELETE|INSERT|UPDATE|ALTER|CREATE|TRUNCATE|RENAME)\b/i,

  /**
   * SQL execution commands
   */
  EXECUTION_COMMANDS: /\b(EXEC|EXECUTE|SCRIPT)\b/i,

  /**
   * SQL comment patterns that can hide malicious code
   */
  LINE_COMMENT: /--(\s|$)/,
  BLOCK_COMMENT_START: /\/\*/,
  BLOCK_COMMENT_END: /\*\//,

  /**
   * Chained dangerous statements
   */
  CHAINED_DANGEROUS:
    /;\s*(DROP|DELETE|INSERT|UPDATE|ALTER|CREATE|TRUNCATE|RENAME|REPLACE)/i,

  /**
   * SQL injection via string manipulation
   *
   * The OR-comparison patterns detect a literal-to-literal comparison guarded
   * by OR — the shape of a tautology bypass such as `' OR '1'='1` or
   * `" OR "a"="a`. They deliberately require a quoted/numeric literal (not an
   * identifier) on the left of `=` so that ordinary disjunctive filters like
   * `type = 'A' OR type = 'B'` are NOT flagged. The standalone numeric
   * tautology `OR 1=1` is covered by {@link SQL_PATTERNS.TAUTOLOGY}.
   */
  STRING_INJECTION_SINGLE: /';.*--/,
  STRING_INJECTION_DOUBLE: /\bOR\s+("[^"]*"?|\d+)\s*=\s*("[^"]*"?|\d+)/i,
  STRING_INJECTION_OR_SINGLE: /\bOR\s+('[^']*'?|\d+)\s*=\s*('[^']*'?|\d+)/i,

  /**
   * Tautology attacks (always true conditions)
   */
  TAUTOLOGY: /\bor\s+1\s*=\s*1\b/i,

  /**
   * UNION-based injection attacks
   *
   * Kept for reference/back-compat but NOT enforced (see
   * {@link SQL_INJECTION_PATTERNS}). This validator gates the whole query to
   * SELECT/WITH/DESCRIBE/EXPLAIN, so `SELECT secret FROM system.users` is
   * already permitted on its own — a `UNION ALL SELECT` of the same adds no
   * read surface, while legitimate queries (and several shipped query-configs)
   * use `UNION ALL SELECT` routinely.
   */
  UNION_INJECTION: /\bunion\s+(all\s+)?select\b/i,

  /** ClickHouse SET commands that modify server behavior */
  SET_COMMAND: /\bSET\b/i,

  /** ClickHouse SYSTEM commands (RELOAD, SHUTDOWN, etc.) - not system.table references */
  SYSTEM_COMMAND:
    /\bSYSTEM\s+(RELOAD|SHUTDOWN|KILL|FLUSH|SYNC|START|STOP|DROP)\b/i,

  /** KILL queries that terminate running operations */
  KILL_COMMAND: /\bKILL\b/i,

  /** ATTACH/DETACH operations on tables and databases */
  ATTACH_DETACH: /\b(ATTACH|DETACH)\b/i,

  /** GRANT/REVOKE permission operations */
  PERMISSION_COMMANDS: /\b(GRANT|REVOKE)\b/i,

  /**
   * Server-side file-write clauses: `INTO OUTFILE '...'` and `INTO FILE '...'`.
   * ClickHouse `SELECT ... INTO OUTFILE 'path'` writes server-side output to a
   * filesystem path reachable by the ClickHouse process; `INTO FILE` is an
   * equivalent alias. Blocked regardless of file extension, quote style, or
   * surrounding whitespace.
   */
  INTO_FILE_WRITE: /\bINTO\s+(OUTFILE|FILE)\b/i,

  /**
   * ClickHouse table functions that read from external sources (network,
   * local files, other databases, data lakes). Derived from
   * `system.table_functions` (26.5). Pure in-memory or system-internal
   * functions (numbers, generateRandom, merge, view, values, format, cluster,
   * clusterAllReplicas, ...) are intentionally not listed.
   *
   * The name may be wrapped in backticks or double quotes; quoted names are
   * normalized before scanning (see {@link unquoteCallNames}).
   */
  DANGEROUS_FUNCTIONS:
    /\b(remote|remoteSecure|url|urlCluster|s3|s3Cluster|hdfs|hdfsCluster|input|jdbc|odbc|mysql|postgresql|sqlite|file|fileCluster|filesystem|executable|mongodb|redis|hive|ytsaurus|arrowFlight|azureBlobStorage|azureBlobStorageCluster|gcs|oss|cosn|deltaLake|deltaLakeCluster|deltaLakeS3|deltaLakeS3Cluster|deltaLakeAzure|deltaLakeAzureCluster|deltaLakeLocal|hudi|hudiCluster|iceberg|icebergCluster|icebergS3|icebergS3Cluster|icebergAzure|icebergAzureCluster|icebergHDFS|icebergHDFSCluster|icebergLocal|icebergLocalCluster|paimon|paimonCluster|paimonS3|paimonS3Cluster|paimonAzure|paimonAzureCluster|paimonHDFS|paimonHDFSCluster|paimonLocal|prometheusQuery|prometheusQueryRange)["`]?\s*\(/i,
} as const

/**
 * Array of all SQL injection patterns for iteration
 *
 * @internal
 */
const SQL_INJECTION_PATTERNS = [
  SQL_PATTERNS.DANGEROUS_KEYWORDS,
  SQL_PATTERNS.EXECUTION_COMMANDS,
  SQL_PATTERNS.CHAINED_DANGEROUS,
  SQL_PATTERNS.STRING_INJECTION_SINGLE,
  SQL_PATTERNS.STRING_INJECTION_OR_SINGLE,
  SQL_PATTERNS.STRING_INJECTION_DOUBLE,
  SQL_PATTERNS.TAUTOLOGY,
  // UNION_INJECTION intentionally omitted: the query is already gated to
  // SELECT/WITH and `UNION ALL SELECT` adds no read surface (see its docstring).
  SQL_PATTERNS.SET_COMMAND,
  SQL_PATTERNS.SYSTEM_COMMAND,
  SQL_PATTERNS.KILL_COMMAND,
  SQL_PATTERNS.ATTACH_DETACH,
  SQL_PATTERNS.PERMISSION_COMMANDS,
  // Server-side file-write clauses (INTO OUTFILE / INTO FILE) are blocked even
  // when blankLiterals is NOT applied, because the clause tokens themselves
  // (not a literal) carry the intent. blankLiterals still keeps the file path
  // string inert so a LIKE '%INTO OUTFILE%' audit query is not mis-flagged.
  SQL_PATTERNS.INTO_FILE_WRITE,
  SQL_PATTERNS.DANGEROUS_FUNCTIONS,
]

/** Thrown when the scanner cannot read the query the way ClickHouse would. */
const UNSUPPORTED_SQL_SYNTAX = 'Unsupported SQL syntax'

function unsupportedSql(): never {
  throw new Error(UNSUPPORTED_SQL_SYNTAX)
}

/** ASCII letter, digit, or underscore. Matches ClickHouse `isWordCharASCII`. */
function isAsciiWordChar(ch: string | undefined): boolean {
  if (!ch) return false
  const c = ch.charCodeAt(0)
  return (
    (c >= 48 && c <= 57) ||
    (c >= 65 && c <= 90) ||
    (c >= 97 && c <= 122) ||
    c === 95
  )
}

/**
 * A closed dollar-quoted string at `i`, or null when this `$` is not one.
 *
 * ClickHouse only starts a dollar-quoted string when `$` begins a token and a
 * later copy of the same tag exists. The tag between the dollars is zero or
 * more ASCII letters, digits, and underscores, in any order (a leading digit
 * is allowed). There is no tag-length limit. An unclosed tag is not a literal:
 * ClickHouse reads it as an identifier instead.
 */
function matchDollarQuote(
  sql: string,
  i: number
): { openEnd: number; closeStart: number; closeEnd: number } | null {
  const prev = i > 0 ? sql[i - 1] : undefined
  // A bareword consumes word characters and `$`, so a `$` after either is not
  // the start of a literal. Rejecting it (the caller does) is stricter than
  // treating the tail as a string.
  if (isAsciiWordChar(prev) || prev === '$') return null

  let j = i + 1
  while (j < sql.length && isAsciiWordChar(sql[j])) j += 1
  if (j >= sql.length || sql[j] !== '$') return null

  const openEnd = j + 1
  const tag = sql.slice(i, openEnd)
  const closeStart = sql.indexOf(tag, openEnd)
  if (closeStart < 0) return null
  return { openEnd, closeStart, closeEnd: closeStart + tag.length }
}

/**
 * Strip SQL comments to their whitespace equivalent, leaving string literals and
 * quoted identifiers untouched.
 *
 * ClickHouse treats a comment as insignificant whitespace between tokens, so a
 * `/* ... *\/` block or `--` / `#` line comment placed between a function name and
 * its `(` (e.g. `remote/*x*\/(...)`) parses identically to `remote(...)`. The
 * keyword/function blocklists below only see raw text, so without normalization a
 * comment can be used to break up an otherwise-blocked token. Replacing each
 * comment with a single space mirrors ClickHouse's own tokenization: it re-joins
 * `remote/**\/(` into a matchable `remote (`, while a comment placed *inside* an
 * identifier (`remo/**\/te`) stays split — exactly as ClickHouse would read it.
 *
 * Comment markers are only honored outside string literals (`'...'`), quoted
 * identifiers (`"..."`), and backtick identifiers (`` `...` ``), so a benign
 * literal like `'a -- b'` or `'/* not a comment *\/'` is never mistaken for a
 * comment.
 *
 * Dollar-quoted strings (`$$...$$`, `$tag$...$tag$`) are literals too, and block
 * comments nest, as in ClickHouse. A dollar-quoted string is accepted only when
 * {@link matchDollarQuote} finds the same span ClickHouse would. Anything else
 * that would leave the scanner and ClickHouse on different tokens is rejected:
 * a `$` that is not that literal, a `//` line comment, a `#` that is not a
 * ClickHouse line comment, a non-ASCII character, or an unterminated string,
 * quoted name, or block comment. Those characters
 * are still allowed inside literals, quoted names, and comments.
 *
 * With `blankLiterals`, the CONTENTS of single-quoted (and dollar-quoted) string literals are
 * additionally replaced by spaces (newlines preserved) while their delimiting
 * quotes stay in place, so the result is still structurally valid SQL. This is
 * what the keyword/function blocklists scan: a literal is *data*, and
 * `WHERE query LIKE '%DROP TABLE%'` must not read as a DROP statement.
 * Double-quoted and backtick identifiers are NEVER blanked — they are names,
 * not data, and {@link SQL_PATTERNS.STRING_INJECTION_DOUBLE} needs them intact.
 *
 * @param sql - The raw SQL string
 * @param options.blankLiterals - Also blank single-quoted literal contents
 * @returns The SQL with all comments replaced by single spaces
 * @throws {Error} When the query contains unsupported syntax or an unterminated literal or comment
 * @internal
 */
export function stripSqlComments(
  sql: string,
  options: { blankLiterals?: boolean } = {}
): string {
  const blankLiterals = options.blankLiterals === true
  // Blank a literal's content char, keeping newlines so line structure (and any
  // non-dotall pattern that relies on it) is unchanged.
  const mask = (c: string) => (c === '\n' ? '\n' : ' ')
  let out = ''
  let i = 0
  const n = sql.length
  // Active string/identifier quote char, or null when in normal SQL context.
  let quote: "'" | '"' | '`' | null = null

  while (i < n) {
    const ch = sql[i]

    if (quote !== null) {
      // Inside a string literal or quoted identifier: copy verbatim (or blank
      // the contents of a `'...'` literal when asked), honoring both backslash
      // escapes (\' \" \`) and SQL-standard doubled quotes ('').
      const blank = blankLiterals && quote === "'"
      if (ch === '\\' && i + 1 < n) {
        const esc = sql[i + 1]
        out += blank ? mask(ch) + mask(esc) : ch + esc
        i += 2
        continue
      }
      if (ch === quote) {
        if (sql[i + 1] === quote) {
          // Doubled quote is an escaped quote, still inside the literal.
          out += blank ? mask(ch) + mask(ch) : ch + sql[i + 1]
          i += 2
          continue
        }
        // Closing delimiter: always kept so the quote structure survives.
        quote = null
        out += ch
        i += 1
        continue
      }
      out += blank ? mask(ch) : ch
      i += 1
      continue
    }

    // Code context. Non-ASCII bytes are whitespace, identifier quotes, or an
    // error in ClickHouse; reject them here instead of guessing which.
    if (ch.charCodeAt(0) > 0x7f) unsupportedSql()

    // Normal SQL context: detect comment openers before anything else.
    if (ch === '/' && sql[i + 1] === '*') {
      // Block comment: ClickHouse nests them, so track depth until the
      // matching */. An unclosed comment is rejected rather than discarded.
      let depth = 1
      i += 2
      while (i < n && depth > 0) {
        if (sql[i] === '/' && sql[i + 1] === '*') {
          depth += 1
          i += 2
        } else if (sql[i] === '*' && sql[i + 1] === '/') {
          depth -= 1
          i += 2
        } else {
          i += 1
        }
      }
      if (depth > 0) unsupportedSql()
      out += ' '
      continue
    }
    if (ch === '/' && sql[i + 1] === '/') unsupportedSql()
    if (ch === '#') {
      // ClickHouse starts a `#` comment only when the next byte is a space or `!`.
      // Any other `#` is an error token, so do not treat it as a comment.
      const next = sql[i + 1]
      if (next !== ' ' && next !== '!') unsupportedSql()
      i += 1
      while (i < n && sql[i] !== '\n') i += 1
      out += ' '
      continue
    }
    if (ch === '-' && sql[i + 1] === '-') {
      // Line comment (`--`): skip until newline, which is preserved.
      i += 2
      while (i < n && sql[i] !== '\n') i += 1
      out += ' '
      continue
    }

    if (ch === '$') {
      const heredoc = matchDollarQuote(sql, i)
      if (!heredoc) unsupportedSql()
      out += sql.slice(i, heredoc.openEnd)
      for (let k = heredoc.openEnd; k < heredoc.closeStart; k += 1) {
        out += blankLiterals ? mask(sql[k]) : sql[k]
      }
      out += sql.slice(heredoc.closeStart, heredoc.closeEnd)
      i = heredoc.closeEnd
      continue
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
    }
    out += ch
    i += 1
  }

  if (quote !== null) unsupportedSql()

  return out
}

/**
 * Replace a quoted identifier that directly precedes `(` with its decoded bare
 * name, so `\`url\`(...)` and `"url"(...)` are scanned like `url(...)`.
 * ClickHouse decodes the same escapes inside quoted identifiers as in string
 * literals (e.g. `\\x72`), so they are decoded here too. Only identifiers in
 * call position are touched; other quoted text is left as is.
 *
 * @internal
 */
function unquoteCallNames(sql: string): string {
  const escapes: Record<string, string> = {
    n: '\n',
    t: '\t',
    r: '\r',
    b: '\b',
    f: '\f',
    a: '\x07',
    v: '\v',
    '0': '\0',
  }
  const decode = (quote: string, body: string): string =>
    body
      .replace(/\\x([0-9a-fA-F]{2})/g, (_x, h: string) =>
        String.fromCharCode(Number.parseInt(h, 16))
      )
      .split(quote + quote)
      .join(quote)
      .replace(/\\([\s\S])/g, (_e, c: string) => escapes[c] ?? c)

  // Single pass: each quoted token is scanned once, so the cost stays linear
  // in the input length (a regex here backtracks on runs of doubled quotes).
  let out = ''
  let i = 0
  while (i < sql.length) {
    const quote = sql[i]
    if (quote !== '"' && quote !== '`') {
      out += quote
      i++
      continue
    }
    let j = i + 1
    let closed = -1
    while (j < sql.length) {
      const ch = sql[j]
      if (ch === '\\') {
        j += 2
      } else if (ch === quote) {
        if (sql[j + 1] === quote) {
          j += 2
        } else {
          closed = j
          break
        }
      } else {
        j++
      }
    }
    if (closed < 0) {
      out += sql.slice(i)
      break
    }
    let k = closed + 1
    while (k < sql.length && /\s/.test(sql[k])) k++
    out +=
      sql[k] === '('
        ? decode(quote, sql.slice(i + 1, closed))
        : sql.slice(i, closed + 1)
    i = closed + 1
  }
  return out
}

/**
 * Validate SQL query for basic safety and correctness
 *
 * Detects common SQL injection patterns and ensures the query is non-empty.
 * Only SELECT queries, WITH (CTE) clauses, DESCRIBE, and EXPLAIN commands are allowed.
 *
 * @param sql - The SQL query string to validate
 * @throws {Error} If the query contains suspicious patterns or is invalid
 *
 * @example
 * ```ts
 * // Valid queries
 * validateSqlQuery('SELECT * FROM system.users')
 * validateSqlQuery('SELECT count() FROM system.tables WHERE name = {name:String}')
 * validateSqlQuery('WITH cte AS (SELECT 1) SELECT * FROM cte')
 * validateSqlQuery('DESCRIBE TABLE system.tables')
 * validateSqlQuery('EXPLAIN PIPELINE SELECT 1')
 * validateSqlQuery('EXPLAIN AST SELECT 1')
 *
 * // Invalid queries - throws errors
 * validateSqlQuery('') // Throws: "SQL query cannot be empty"
 * validateSqlQuery('   ') // Throws: "SQL query cannot be empty"
 * validateSqlQuery('DROP TABLE users') // Throws: "Potentially dangerous SQL detected"
 * validateSqlQuery("SELECT * FROM users WHERE name = '' OR 1=1 --'") // Throws
 * ```
 */
export function validateSqlQuery(sql: string): void {
  if (!sql || sql.trim().length === 0) {
    throw new Error('SQL query cannot be empty')
  }

  // Normalize comments away BEFORE running keyword/function detection. A block or
  // line comment placed between a blocked token and its `(` (e.g. `remote/*x*/(`)
  // otherwise slips past `\s*\(` while parsing identically for ClickHouse.
  // See {@link stripSqlComments}.
  const normalized = stripSqlComments(sql)

  // The blocklists scan a second copy whose string-literal CONTENTS are blanked
  // (quotes kept, so the query's structure — and the OR-tautology patterns that
  // rely on it — is unchanged). Text inside a literal is data, never executable
  // SQL: `WHERE query LIKE '%DROP TABLE%'` and `LIKE '%s3(%'` are routine
  // monitoring queries and must not read as DDL or a table-function call.
  // Quoted names in call position are decoded so `url`(...) reads as url(...).
  const scannable = unquoteCallNames(
    stripSqlComments(sql, { blankLiterals: true })
  )

  for (const pattern of SQL_INJECTION_PATTERNS) {
    if (pattern.test(scannable)) {
      throw new Error(
        'Potentially dangerous SQL detected. Only SELECT, WITH, DESCRIBE, and EXPLAIN queries are allowed.'
      )
    }
  }

  // Check the statement type on the comment-stripped query so a leading comment
  // (in any position/quantity) cannot disguise the real first keyword.
  const trimmed = normalized.trim().toUpperCase()
  if (
    !trimmed.startsWith('SELECT') &&
    !trimmed.startsWith('WITH') &&
    !trimmed.startsWith('DESCRIBE') &&
    !trimmed.startsWith('EXPLAIN')
  ) {
    throw new Error(
      'Only SELECT, WITH (CTE), DESCRIBE, and EXPLAIN queries are allowed'
    )
  }
}
