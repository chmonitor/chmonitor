/**
 * Postgres runtime client — the read-only query path for Postgres sources.
 *
 * The connectivity decision: the standard `pg` driver
 * runs in BOTH runtimes off ONE code path. In the Cloudflare Workers runtime
 * `pg` (>=8.11) auto-selects its `pg-cloudflare` (`cloudflare:sockets` raw TCP)
 * transport under `nodejs_compat`; on Node it uses `net.Socket`. So self-hosted
 * (Docker/K8s, real Node) and Cloud (Worker) share this module with full parity
 * — no second driver, no Hyperdrive binding.
 *
 * Safety posture — this is a MONITORING client, never a write path:
 *   1. Every session is pinned read-only (`SET default_transaction_read_only`),
 *      so Postgres itself rejects any write even if a statement slips the gate.
 *   2. `assertReadOnlyStatement` gates the SQL to a single SELECT/WITH/SHOW/
 *      EXPLAIN/TABLE/VALUES statement and rejects side-effecting functions
 *      (session control, file access, dblink, advisory locks, ...) before it
 *      is ever sent. It is defense-in-depth, not a sandbox: use a
 *      least-privilege, non-superuser role as the real boundary.
 *   3. Queries always run through the extended protocol (a `values` array is
 *      always passed), which rejects multi-statement strings at the wire level.
 *   4. Tight `connectionTimeoutMillis` + `statement_timeout` bound every call.
 */

import { Client, type ClientConfig } from 'pg'

/** Connection parameters for a Postgres source (a subset of `PostgresConfig`). */
export interface PostgresConnectionConfig {
  host: string
  port: number
  user: string
  password: string
  database: string
  /** libpq-style `sslmode`; omitted / unknown falls back to `require`. */
  sslmode?: string
}

/** How long to wait for the TCP connect + auth handshake before failing. */
const CONNECT_TIMEOUT_MS = 8_000
/** Server-side per-statement cap (ms), pushed via `statement_timeout`. */
const STATEMENT_TIMEOUT_MS = 15_000

/**
 * Map a libpq `sslmode` to node-postgres `ssl` options.
 *
 * - `disable`               → no TLS.
 * - `require`  (default)    → TLS, but the certificate is NOT verified
 *                             (matches libpq `require`, which only encrypts).
 * - `verify-ca`/`verify-full` → TLS with certificate verification.
 * - `prefer`/`allow`        → treated as `require` (we never downgrade to
 *                             plaintext opportunistically in a hosted service).
 *
 * Returns `pg`'s `ssl` field (`false` or a `ConnectionOptions`-shaped object).
 */
export function sslOptionsForMode(sslmode?: string): ClientConfig['ssl'] {
  switch ((sslmode ?? 'require').toLowerCase()) {
    case 'disable':
      return false
    case 'verify-ca':
    case 'verify-full':
      return { rejectUnauthorized: true }
    default:
      // require / prefer / allow / unknown → encrypt without cert verification.
      return { rejectUnauthorized: false }
  }
}

const READ_ONLY_LEADING = /^(select|with|show|explain|table|values)\b/i

/**
 * Functions that pass the leading-keyword gate but still have side effects:
 * they end or cancel other sessions, reload or rotate server state, take
 * global advisory locks, execute SQL on remote servers (dblink), read or
 * write server files and large objects, reset statistics, or advance
 * sequences. `dblink`, the advisory-lock family and `pg_stat_reset*` are
 * prefixes covering a whole family.
 *
 * Matched case-insensitively as a name followed by `(`, in executable SQL
 * only (see {@link maskLiteralsAndComments}). A denylist is not complete by
 * nature: the real hardening is a least-privilege, non-superuser role.
 */
const DENIED_FUNCTION =
  /\b(dblink\w*|lo_export|lo_import|nextval|pg_(?:try_)?advisory_\w*|pg_cancel_backend|pg_ls_dir|pg_read_binary_file|pg_read_file|pg_reload_conf|pg_rotate_logfile|pg_stat_reset\w*|pg_terminate_backend|set_config|setval)\s*\(/i

/**
 * Blank out string literals and comments so {@link DENIED_FUNCTION} only sees
 * executable SQL. Quoted identifiers stay verbatim: `"pg_terminate_backend"(1)`
 * still calls the function. Handles `''` doubling, E-string backslash escapes,
 * `$tag$` dollar quoting, and nested block comments, as Postgres does.
 */
function maskLiteralsAndComments(sql: string): string {
  const n = sql.length
  let out = ''
  let i = 0
  while (i < n) {
    const ch = sql[i]
    // -- line comment
    if (ch === '-' && sql[i + 1] === '-') {
      while (i < n && sql[i] !== '\n') {
        out += ' '
        i++
      }
      continue
    }
    // /* block comment */ (Postgres nests them)
    if (ch === '/' && sql[i + 1] === '*') {
      let depth = 1
      out += '  '
      i += 2
      while (i < n && depth > 0) {
        if (sql[i] === '/' && sql[i + 1] === '*') {
          depth++
          out += '  '
          i += 2
        } else if (sql[i] === '*' && sql[i + 1] === '/') {
          depth--
          out += '  '
          i += 2
        } else {
          out += sql[i] === '\n' ? '\n' : ' '
          i++
        }
      }
      continue
    }
    // $tag$ ... $tag$ dollar-quoted string
    if (ch === '$') {
      const tag = /^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/.exec(sql.slice(i))
      if (tag) {
        const delimiter = tag[0]
        const end = sql.indexOf(delimiter, i + delimiter.length)
        const stop = end === -1 ? n : end + delimiter.length
        out += ' '.repeat(stop - i)
        i = stop
        continue
      }
    }
    // '...' string literal; E'...' honors backslash escapes
    if (ch === "'") {
      const escapeString =
        i > 0 &&
        (sql[i - 1] === 'e' || sql[i - 1] === 'E') &&
        (i < 2 || !/\w/.test(sql[i - 2]))
      out += "'"
      i++
      while (i < n) {
        if (escapeString && sql[i] === '\\' && i + 1 < n) {
          out += '  '
          i += 2
          continue
        }
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") {
            out += '  '
            i += 2
            continue
          }
          out += "'"
          i++
          break
        }
        out += sql[i] === '\n' ? '\n' : ' '
        i++
      }
      continue
    }
    // "..." quoted identifier: kept verbatim (a name, not data)
    if (ch === '"') {
      out += '"'
      i++
      while (i < n) {
        if (sql[i] === '"') {
          if (sql[i + 1] === '"') {
            out += '""'
            i += 2
            continue
          }
          out += '"'
          i++
          break
        }
        out += sql[i]
        i++
      }
      continue
    }
    out += ch
    i++
  }
  return out
}

/**
 * Reject anything that isn't a single read-only statement.
 *
 * Defense-in-depth on top of the session's read-only transaction: catches
 * writes early with a clear message and blocks multi-statement injection. The
 * authoritative guard is still `default_transaction_read_only = on`.
 *
 * @throws Error when the SQL is multi-statement or not obviously read-only.
 */
export function assertReadOnlyStatement(sql: string): void {
  const trimmed = sql.trim().replace(/;+\s*$/, '')
  if (trimmed.length === 0) {
    throw new Error('Empty SQL statement')
  }
  // A remaining `;` means more than one statement was supplied.
  if (trimmed.includes(';')) {
    throw new Error('Only a single SQL statement is allowed')
  }
  if (!READ_ONLY_LEADING.test(trimmed)) {
    throw new Error(
      'Only read-only statements are allowed (SELECT, WITH, SHOW, EXPLAIN, TABLE, VALUES)'
    )
  }
  const denied = DENIED_FUNCTION.exec(maskLiteralsAndComments(trimmed))?.[1]
  if (denied) {
    throw new Error(
      `Function "${denied}" is not allowed in read-only statements`
    )
  }
}

/**
 * Build (but do not connect) a `pg` client for a Postgres source.
 *
 * Callers own the lifecycle: `await client.connect()` then `client.end()` in a
 * `finally`. Prefer {@link queryPostgres} for the common one-shot read.
 */
export function createPostgresClient(config: PostgresConnectionConfig): Client {
  return new Client({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    ssl: sslOptionsForMode(config.sslmode),
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    // Never fall back to a Unix socket or env-derived host — we only ever want
    // the explicit, SSRF-validated TCP target.
    statement_timeout: STATEMENT_TIMEOUT_MS,
  })
}

/**
 * Connect, pin the session read-only, run ONE read-only statement, disconnect.
 *
 * @param config  Validated Postgres connection parameters.
 * @param sql     A single read-only statement (see {@link assertReadOnlyStatement}).
 * @param params  Optional bind params; the extended protocol is always used.
 * @returns The result rows plus the field metadata `pg` reports.
 */
export async function queryPostgres<
  T extends Record<string, unknown> = Record<string, unknown>,
>(
  config: PostgresConnectionConfig,
  sql: string,
  params?: ReadonlyArray<unknown>
): Promise<{ rows: T[]; fields: { name: string; dataTypeID: number }[] }> {
  assertReadOnlyStatement(sql)

  const client = createPostgresClient(config)
  try {
    await client.connect()
    // Pin the whole session read-only so Postgres rejects any write server-side.
    await client.query('SET default_transaction_read_only = on')
    // Always pass a values array → extended (single-statement) protocol.
    const result = await client.query({
      text: sql,
      values: (params ?? []) as unknown[],
    })
    return {
      rows: result.rows as T[],
      fields: result.fields.map((f) => ({
        name: f.name,
        dataTypeID: f.dataTypeID,
      })),
    }
  } finally {
    await client.end().catch(() => undefined)
  }
}

/**
 * Normalize a thrown `pg` error into a classifier-friendly string.
 *
 * The connection-error classifier (`lib/connection-errors.ts`) is purely
 * string-based, but `pg`'s most reliable signal is the SQLSTATE on `err.code`
 * (`28P01`, `3D000`, `08006`, …) or a Node network code (`ECONNREFUSED`, …).
 * Appending the code makes classification robust regardless of message wording.
 */
export function formatPostgresError(err: unknown): string {
  const e = err as { message?: unknown; code?: unknown } | null | undefined
  const msg =
    e && typeof e.message === 'string' && e.message.trim().length > 0
      ? e.message
      : 'Postgres connection failed'
  const code = e && typeof e.code === 'string' ? e.code : undefined
  return code ? `${msg} [${code}]` : msg
}

/**
 * One-shot connectivity probe: connect and read the server version.
 *
 * Mirrors the ClickHouse `SELECT version()` test path. Returns the version
 * string on success; throws the raw driver error on failure so the caller can
 * classify it (see `lib/connection-errors.ts`).
 */
export async function getPostgresVersion(
  config: PostgresConnectionConfig
): Promise<string> {
  const { rows } = await queryPostgres<{ version: string }>(
    config,
    'SELECT version() AS version'
  )
  return rows[0]?.version ?? ''
}
