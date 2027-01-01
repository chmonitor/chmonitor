/**
 * Regression: every shipped query-config SQL must pass the security validator.
 *
 * `validateSqlQuery` gates every free-form SQL entry point (AI agent tools, the
 * MCP `query` tool, the explorer custom-query box, and the `/api/v1/data` and
 * `/api/v1/explain` routes). If the dashboard itself ships a query the
 * validator rejects, a user who copies that query into any of those surfaces is
 * blocked from a query the product demonstrably considers safe.
 *
 * This previously failed for 8 shipped configs (false positives in the denylist
 * for `UNION ALL SELECT`, the read-only `replace()` function, and disjunctive
 * `col = 'A' OR col = 'B'` filters). The validator was tightened to keep
 * blocking real DDL/DML and dangerous table functions while allowing these.
 *
 * This test is intentionally corpus-wide (not a fixed list) so any NEW shipped
 * query that the validator would reject fails here immediately.
 */

import {
  getAllSqlStrings,
  validateSqlQuery,
} from '../../../../../../packages/sql-builder/src/index.ts'
import { queries } from '../index'
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUILTIN_RULES } from '@/lib/alerting/builtin-rules'
import { getAvailableCharts, getChartQuery } from '@/lib/api/chart-registry'

const REPO_ROOT = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../../../'
)

type SqlSample = { name: string; sql: string }

function walkFiles(dir: string, accept: (path: string) => boolean): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    const info = statSync(path)
    if (info.isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist' || entry === '.output') {
        continue
      }
      out.push(...walkFiles(path, accept))
    } else if (accept(path)) {
      out.push(path)
    }
  }
  return out
}

/** Read-only statement, ignoring a leading comment. Not a full lexer. */
function looksLikeReadQuery(sql: string): boolean {
  const stripped = sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
    .replace(/#[^\n]*/g, ' ')
    .trim()
  return /^(SELECT|WITH|DESCRIBE|EXPLAIN)\b/i.test(stripped)
}

function sqlFences(markdown: string): string[] {
  const found: string[] = []
  const re = /```sql[^\n]*\n([\s\S]*?)```/gi
  for (const match of markdown.matchAll(re)) {
    if (match[1]) found.push(match[1])
  }
  return found
}

/** Static template literals that are whole read queries (no `${...}` holes). */
function staticQueryLiterals(source: string): string[] {
  const found: string[] = []
  for (let i = 0; i < source.length; i += 1) {
    if (source[i] !== '`') continue
    let j = i + 1
    let body = ''
    let interpolated = false
    while (j < source.length) {
      const ch = source[j]
      if (ch === '\\') {
        body += ch + (source[j + 1] ?? '')
        j += 2
        continue
      }
      if (ch === '$' && source[j + 1] === '{') interpolated = true
      if (ch === '`') break
      body += ch
      j += 1
    }
    if (!interpolated && looksLikeReadQuery(body)) found.push(body)
    i = j
  }
  return found
}

function chartSamples(): SqlSample[] {
  const samples: SqlSample[] = []
  for (const name of getAvailableCharts()) {
    const built = getChartQuery(name, {
      interval: 'toStartOfHour',
      lastHours: 24,
    })
    if (!built) continue
    if ('queries' in built) {
      for (const part of built.queries) {
        samples.push({ name: `chart:${name}`, sql: part.query })
      }
    } else {
      samples.push({ name: `chart:${name}`, sql: built.query })
      if (built.sql) {
        for (const variant of built.sql) {
          samples.push({ name: `chart:${name}`, sql: variant.sql })
        }
      }
    }
  }
  return samples
}

function collectShippedSql(): SqlSample[] {
  const samples: SqlSample[] = []

  for (const config of queries) {
    for (const sql of getAllSqlStrings(config.sql)) {
      samples.push({ name: `query-config:${config.name}`, sql })
    }
  }

  for (const rule of BUILTIN_RULES) {
    const sql = rule.sql as
      | string
      | { since?: string; sql: string }[]
      | undefined
    if (!sql) continue
    if (typeof sql === 'string') {
      samples.push({ name: `alert:${rule.id}`, sql })
    } else {
      for (const variant of sql) {
        samples.push({ name: `alert:${rule.id}`, sql: variant.sql })
      }
    }
  }

  samples.push(...chartSamples())

  const docRoot = join(REPO_ROOT, 'docs/content')
  for (const path of walkFiles(docRoot, (file) => file.endsWith('.mdx'))) {
    const rel = relative(REPO_ROOT, path)
    for (const fence of sqlFences(readFileSync(path, 'utf8'))) {
      if (!looksLikeReadQuery(fence)) continue
      // Admin exports such as SELECT ... INTO OUTFILE are documented on purpose
      // and are rejected by the validator. They are not dashboard queries.
      if (/\bINTO\s+(OUTFILE|FILE)\b/i.test(fence)) continue
      samples.push({ name: `docs:${rel}`, sql: fence })
    }
  }

  const sourceRoots = [
    join(REPO_ROOT, 'packages/mcp-server/src'),
    join(REPO_ROOT, 'apps/dashboard/src/lib/ai'),
  ]
  for (const root of sourceRoots) {
    for (const path of walkFiles(root, (file) => file.endsWith('.ts'))) {
      if (path.includes('/__tests__/') || path.endsWith('.test.ts')) continue
      // Postgres tool files are not ClickHouse SQL.
      if (path.includes('/postgres-')) continue
      const rel = relative(REPO_ROOT, path)
      for (const sql of staticQueryLiterals(readFileSync(path, 'utf8'))) {
        samples.push({ name: `source:${rel}`, sql })
      }
    }
  }

  return samples
}

describe('shipped query-config SQL passes validateSqlQuery', () => {
  test('every query-config SQL variant is accepted by the validator', () => {
    const rejected: { name: string; error: string; sql: string }[] = []

    for (const config of queries) {
      for (const sql of getAllSqlStrings(config.sql)) {
        try {
          validateSqlQuery(sql)
        } catch (error) {
          rejected.push({
            name: config.name,
            error: (error as Error).message,
            sql: sql.replace(/\s+/g, ' ').slice(0, 160),
          })
        }
      }
    }

    if (rejected.length > 0) {
      const report = rejected
        .map((r) => `  - [${r.name}] ${r.error}\n      ${r.sql}`)
        .join('\n')
      throw new Error(
        `${rejected.length} shipped query-config SQL string(s) rejected by validateSqlQuery:\n${report}`
      )
    }

    expect(rejected).toHaveLength(0)
  })

  test('every shipped read query is accepted by the validator', () => {
    const samples = collectShippedSql()
    const rejected: { name: string; error: string; sql: string }[] = []

    for (const sample of samples) {
      try {
        validateSqlQuery(sample.sql)
      } catch (error) {
        rejected.push({
          name: sample.name,
          error: (error as Error).message,
          sql: sample.sql.replace(/\s+/g, ' ').slice(0, 180),
        })
      }
    }

    const names = samples.map((sample) => sample.name)
    expect(names.some((name) => name.startsWith('query-config:'))).toBe(true)
    expect(names.some((name) => name.startsWith('alert:'))).toBe(true)
    expect(names.some((name) => name.startsWith('chart:'))).toBe(true)
    expect(names.some((name) => name.startsWith('docs:'))).toBe(true)
    expect(names.some((name) => name.startsWith('source:'))).toBe(true)

    if (rejected.length > 0) {
      const report = rejected
        .map((item) => `  - [${item.name}] ${item.error}\n      ${item.sql}`)
        .join('\n')
      throw new Error(
        `${rejected.length} shipped SQL string(s) rejected by validateSqlQuery:\n${report}`
      )
    }
  })

  test('corpus is non-empty (guards against an empty/mis-imported registry)', () => {
    const total = queries.reduce(
      (sum, c) => sum + getAllSqlStrings(c.sql).length,
      0
    )
    expect(total).toBeGreaterThan(50)
  })
})
