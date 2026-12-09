import { mock } from 'bun:test'
import * as sqlBuilder from '@chm/sql-builder'

type SqlBuilder = typeof sqlBuilder

/** Replace @chm/sql-builder with the real module plus overrides. */
export function mockSqlBuilder(overrides: Partial<SqlBuilder> = {}) {
  mock.module('@chm/sql-builder', () => ({ ...sqlBuilder, ...overrides }))
}
