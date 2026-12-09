import { mock } from 'bun:test'

type SqlBuilder = typeof import('@chm/sql-builder')

/** Replace @chm/sql-builder with the real module plus overrides. */
export async function mockSqlBuilder(overrides: Partial<SqlBuilder> = {}) {
  const real = await import('@chm/sql-builder')
  mock.module('@chm/sql-builder', () => ({ ...real, ...overrides }))
}
