import { afterAll, beforeEach, describe, expect, it, mock } from 'bun:test'

// Mock the leaf ClickHouse client packages (same approach as
// clickhouse-fetch.test.ts) so getClient() resolves to a controllable
// fake client instead of making a real network call.
const mockClientQuery = mock(() =>
  Promise.resolve({ json: () => Promise.resolve([{ exists: 0 }]) })
)
const mockClient = { query: mockClientQuery }
const mockCreateClient = mock(() => mockClient)

mock.module('@clickhouse/client', () => ({
  createClient: mockCreateClient,
}))
mock.module('@clickhouse/client-web', () => ({
  createClient: mockCreateClient,
}))

afterAll(() => {
  mock.restore()
})

const {
  parseVersion,
  compareVersions,
  meetsMinVersion,
  versionMatchesRange,
  parseSemverRange,
  matchesSemverRange,
  selectVersionedSql,
  getTableInfoMessage,
  SYSTEM_TABLE_INFO,
  checkTableHasData,
  checkTableAvailability,
  getClickHouseVersion,
  setVersionCacheL2Provider,
  clearVersionCache,
  dropUnsupportedSessionTimezone,
} = await import(
  new URL('../clickhouse-version.ts?test=version', import.meta.url).href
)

const { _resetEnvCache: resetEnvCache } = await import(
  '../clickhouse/env-schema'
)
const { clientPool } = await import('../clickhouse/connection-pool')
const { clearTableCache } = await import('../table-existence-cache')
// Same `?test=version` buster as the module under test, so this is the SAME
// pool instance its probes lease from.
const { clientPool: versionPool } = await import(
  new URL('../clickhouse/connection-pool.ts?test=version', import.meta.url).href
)

describe('parseVersion', () => {
  it('parses a standard 3-part version', () => {
    const v = parseVersion('24.3.1')
    expect(v).toEqual({
      major: 24,
      minor: 3,
      patch: 1,
      build: undefined,
      raw: '24.3.1',
    })
  })

  it('parses a 4-part version with build number', () => {
    const v = parseVersion('24.3.1.1')
    expect(v).toEqual({
      major: 24,
      minor: 3,
      patch: 1,
      build: 1,
      raw: '24.3.1.1',
    })
  })

  it('handles a single number (major only)', () => {
    const v = parseVersion('24')
    expect(v.major).toBe(24)
    expect(v.minor).toBe(0)
    expect(v.patch).toBe(0)
  })

  it('handles two-part version', () => {
    const v = parseVersion('24.3')
    expect(v.major).toBe(24)
    expect(v.minor).toBe(3)
    expect(v.patch).toBe(0)
  })

  it('handles empty string gracefully', () => {
    const v = parseVersion('')
    expect(v.major).toBe(0)
    expect(v.minor).toBe(0)
    expect(v.patch).toBe(0)
    expect(v.raw).toBe('')
  })
})

// 23.3 LTS rejects `session_timezone` (UNKNOWN_SETTING) and fails the whole
// query, so any page or chart sent with a user timezone errored there.
describe('dropUnsupportedSessionTimezone', () => {
  const tz = { session_timezone: 'Asia/Ho_Chi_Minh', readonly: '1' }

  it('drops session_timezone below 23.8', () => {
    expect(
      dropUnsupportedSessionTimezone(tz, parseVersion('23.3.22.3'))
    ).toEqual({ readonly: '1' })
  })

  it('keeps session_timezone on 23.8 and later', () => {
    expect(
      dropUnsupportedSessionTimezone(tz, parseVersion('23.8.16.40'))
    ).toEqual(tz)
  })

  it('keeps settings unchanged when the version is unknown', () => {
    expect(dropUnsupportedSessionTimezone(tz, null)).toEqual(tz)
    expect(
      dropUnsupportedSessionTimezone(undefined, parseVersion('23.3'))
    ).toBeUndefined()
  })
})

describe('compareVersions', () => {
  it('returns 0 for equal versions', () => {
    const a = parseVersion('24.3.1')
    const b = parseVersion('24.3.1')
    expect(compareVersions(a, b)).toBe(0)
  })

  it('returns positive when a > b (major)', () => {
    const a = parseVersion('25.1.0')
    const b = parseVersion('24.3.1')
    expect(compareVersions(a, b)).toBeGreaterThan(0)
  })

  it('returns negative when a < b (major)', () => {
    const a = parseVersion('23.8.1')
    const b = parseVersion('24.3.1')
    expect(compareVersions(a, b)).toBeLessThan(0)
  })

  it('compares minor when major is equal', () => {
    const a = parseVersion('24.5.0')
    const b = parseVersion('24.3.0')
    expect(compareVersions(a, b)).toBeGreaterThan(0)
  })

  it('compares patch when major and minor are equal', () => {
    const a = parseVersion('24.3.2')
    const b = parseVersion('24.3.1')
    expect(compareVersions(a, b)).toBeGreaterThan(0)
  })

  it('ignores build number in comparison', () => {
    const a = parseVersion('24.3.1.5')
    const b = parseVersion('24.3.1.1')
    // build is not compared, returns 0
    expect(compareVersions(a, b)).toBe(0)
  })
})

describe('meetsMinVersion', () => {
  it('returns true when version meets minimum', () => {
    const v = parseVersion('24.5.1')
    expect(meetsMinVersion(v, 24)).toBe(true)
  })

  it('returns false when version is below minimum', () => {
    const v = parseVersion('23.8.1')
    expect(meetsMinVersion(v, 24)).toBe(false)
  })

  it('checks minor version', () => {
    const v = parseVersion('24.3.1')
    expect(meetsMinVersion(v, 24, 5)).toBe(false)
    expect(meetsMinVersion(v, 24, 3)).toBe(true)
    expect(meetsMinVersion(v, 24, 1)).toBe(true)
  })

  it('checks patch version', () => {
    const v = parseVersion('24.3.1')
    expect(meetsMinVersion(v, 24, 3, 2)).toBe(false)
    expect(meetsMinVersion(v, 24, 3, 1)).toBe(true)
  })
})

describe('parseSemverRange', () => {
  it('parses >= prefix', () => {
    const bounds = parseSemverRange('>=24.1')
    expect(bounds.min).toEqual(expect.objectContaining({ major: 24, minor: 1 }))
    expect(bounds.minInclusive).toBe(true)
  })

  it('parses > prefix (exclusive)', () => {
    const bounds = parseSemverRange('>24.1')
    expect(bounds.min).toEqual(expect.objectContaining({ major: 24, minor: 1 }))
    expect(bounds.minInclusive).toBe(false)
  })

  it('parses <= prefix', () => {
    const bounds = parseSemverRange('<=24.5')
    expect(bounds.max).toEqual(expect.objectContaining({ major: 24, minor: 5 }))
    expect(bounds.maxInclusive).toBe(true)
  })

  it('parses < prefix (exclusive)', () => {
    const bounds = parseSemverRange('<24.5')
    expect(bounds.max).toEqual(expect.objectContaining({ major: 24, minor: 5 }))
    expect(bounds.maxInclusive).toBe(false)
  })

  it('parses compound range ">=24.1 <24.5"', () => {
    const bounds = parseSemverRange('>=24.1 <24.5')
    expect(bounds.min).toEqual(expect.objectContaining({ major: 24, minor: 1 }))
    expect(bounds.minInclusive).toBe(true)
    expect(bounds.max).toEqual(expect.objectContaining({ major: 24, minor: 5 }))
    expect(bounds.maxInclusive).toBe(false)
  })

  it('parses caret range ^24.1.2', () => {
    const bounds = parseSemverRange('^24.1.2')
    expect(bounds.min).toEqual(
      expect.objectContaining({ major: 24, minor: 1, patch: 2 })
    )
    expect(bounds.minInclusive).toBe(true)
    expect(bounds.max).toEqual(
      expect.objectContaining({ major: 25, minor: 0, patch: 0 })
    )
    expect(bounds.maxInclusive).toBe(false)
  })

  it('parses tilde range ~24.1.2', () => {
    const bounds = parseSemverRange('~24.1.2')
    expect(bounds.min).toEqual(
      expect.objectContaining({ major: 24, minor: 1, patch: 2 })
    )
    expect(bounds.minInclusive).toBe(true)
    expect(bounds.max).toEqual(
      expect.objectContaining({ major: 24, minor: 2, patch: 0 })
    )
    expect(bounds.maxInclusive).toBe(false)
  })

  it('parses plain version as caret-like range', () => {
    const bounds = parseSemverRange('24.1')
    expect(bounds.min).toEqual(expect.objectContaining({ major: 24, minor: 1 }))
    expect(bounds.minInclusive).toBe(true)
    expect(bounds.max).toEqual(
      expect.objectContaining({ major: 25, minor: 0, patch: 0 })
    )
    expect(bounds.maxInclusive).toBe(false)
  })

  it('parses =version', () => {
    const bounds = parseSemverRange('=24.3')
    expect(bounds.min).toEqual(expect.objectContaining({ major: 24, minor: 3 }))
    expect(bounds.minInclusive).toBe(true)
    expect(bounds.max).toEqual(expect.objectContaining({ major: 25 }))
  })

  it('returns default bounds for empty string', () => {
    const bounds = parseSemverRange('')
    expect(bounds.min).toBeUndefined()
    expect(bounds.max).toBeUndefined()
    expect(bounds.minInclusive).toBe(true)
    expect(bounds.maxInclusive).toBe(true)
  })

  it('returns default bounds for whitespace', () => {
    const bounds = parseSemverRange('   ')
    expect(bounds.min).toBeUndefined()
    expect(bounds.max).toBeUndefined()
  })
})

describe('matchesSemverRange', () => {
  it('matches >=24.1 for version 24.3.1', () => {
    const v = parseVersion('24.3.1')
    expect(matchesSemverRange(v, '>=24.1')).toBe(true)
  })

  it('does not match >=24.5 for version 24.3.1', () => {
    const v = parseVersion('24.3.1')
    expect(matchesSemverRange(v, '>=24.5')).toBe(false)
  })

  it('matches range >=24.1 <24.5 for 24.3.1', () => {
    const v = parseVersion('24.3.1')
    expect(matchesSemverRange(v, '>=24.1 <24.5')).toBe(true)
  })

  it('does not match range >=24.1 <24.2 for 24.3.1', () => {
    const v = parseVersion('24.3.1')
    expect(matchesSemverRange(v, '>=24.1 <24.2')).toBe(false)
  })

  it('matches ^24.1 for 24.3.1', () => {
    const v = parseVersion('24.3.1')
    expect(matchesSemverRange(v, '^24.1')).toBe(true)
  })

  it('does not match ^24.1 for 25.0.0', () => {
    const v = parseVersion('25.0.0')
    expect(matchesSemverRange(v, '^24.1')).toBe(false)
  })

  it('matches ~24.3.1 for 24.3.5', () => {
    const v = parseVersion('24.3.5')
    expect(matchesSemverRange(v, '~24.3.1')).toBe(true)
  })

  it('does not match ~24.3.1 for 24.4.0', () => {
    const v = parseVersion('24.4.0')
    expect(matchesSemverRange(v, '~24.3.1')).toBe(false)
  })

  it('matches >24.1 (exclusive) for 24.2.0', () => {
    const v = parseVersion('24.2.0')
    expect(matchesSemverRange(v, '>24.1')).toBe(true)
  })

  it('does not match >24.1 (exclusive) for 24.1.0', () => {
    const v = parseVersion('24.1.0')
    expect(matchesSemverRange(v, '>24.1')).toBe(false)
  })

  it('matches <=24.3 for 24.3.0', () => {
    const v = parseVersion('24.3.0')
    expect(matchesSemverRange(v, '<=24.3')).toBe(true)
  })

  it('matches plain version 24.1 for 24.3.5', () => {
    const v = parseVersion('24.3.5')
    expect(matchesSemverRange(v, '24.1')).toBe(true) // >=24.1 <25.0
  })
})

describe('selectVersionedSql requires', () => {
  const LOG = 'system.asynchronous_metric_log'
  const sql = [
    { since: '1.0', sql: 'ZERO' },
    { since: '1.0', sql: 'ASYNC', requires: [LOG] },
    { since: '25.6', sql: 'NEW' },
  ]
  const v = parseVersion('24.8.1')

  it('picks the requires variant when its table exists', () => {
    expect(selectVersionedSql(sql, v, new Set([LOG]))).toBe('ASYNC')
  })

  it('falls back to the variant before it when the table is absent', () => {
    expect(selectVersionedSql(sql, v, new Set())).toBe('ZERO')
  })

  it('treats unknown table info as absent', () => {
    expect(selectVersionedSql(sql, v)).toBe('ZERO')
  })

  it('needs every required table', () => {
    const two = [
      { since: '1.0', sql: 'ZERO' },
      { since: '1.0', sql: 'BOTH', requires: [LOG, 'system.metric_log'] },
    ]
    expect(selectVersionedSql(two, v, new Set([LOG]))).toBe('ZERO')
    expect(
      selectVersionedSql(two, v, new Set([LOG, 'system.metric_log']))
    ).toBe('BOTH')
  })

  it('still prefers a newer since over a requires variant', () => {
    expect(
      selectVersionedSql(sql, parseVersion('25.6.1'), new Set([LOG]))
    ).toBe('NEW')
  })

  it('picks by version only when no entry qualifies', () => {
    const only = [{ since: '1.0', sql: 'ASYNC', requires: [LOG] }]
    expect(selectVersionedSql(only, v, new Set())).toBe('ASYNC')
  })

  it('leaves entries without requires unchanged', () => {
    const plain = [
      { since: '23.8', sql: 'V23_8' },
      { since: '24.1', sql: 'V24_1' },
    ]
    expect(selectVersionedSql(plain, v)).toBe('V24_1')
    expect(selectVersionedSql(plain, v, new Set())).toBe('V24_1')
  })
})

describe('selectVersionedSql', () => {
  it('returns string as-is', () => {
    expect(selectVersionedSql('SELECT 1', null)).toBe('SELECT 1')
  })

  it('throws on empty array', () => {
    expect(() => selectVersionedSql([], parseVersion('24.1'))).toThrow(
      'VersionedSql array cannot be empty'
    )
  })

  it('returns first (oldest) entry when no version', () => {
    const sql = [
      { since: '23.8', sql: 'OLD' },
      { since: '24.1', sql: 'NEW' },
    ]
    expect(selectVersionedSql(sql, null)).toBe('OLD')
  })

  it('selects the highest since <= current version', () => {
    const sql = [
      { since: '23.8', sql: 'V23_8' },
      { since: '24.1', sql: 'V24_1' },
      { since: '24.5', sql: 'V24_5' },
    ]
    const v = parseVersion('24.3.1')
    expect(selectVersionedSql(sql, v)).toBe('V24_1')
  })

  it('selects exact match version', () => {
    const sql = [
      { since: '23.8', sql: 'V23_8' },
      { since: '24.1', sql: 'V24_1' },
    ]
    const v = parseVersion('24.1.0')
    expect(selectVersionedSql(sql, v)).toBe('V24_1')
  })

  it('selects newest entry for very new version', () => {
    const sql = [
      { since: '23.8', sql: 'V23_8' },
      { since: '24.1', sql: 'V24_1' },
    ]
    const v = parseVersion('25.0.0')
    expect(selectVersionedSql(sql, v)).toBe('V24_1')
  })

  it('falls back to oldest when version is older than all entries', () => {
    const sql = [
      { since: '23.8', sql: 'V23_8' },
      { since: '24.1', sql: 'V24_1' },
    ]
    const v = parseVersion('22.1.0')
    expect(selectVersionedSql(sql, v)).toBe('V23_8')
  })

  it('handles unsorted input array', () => {
    const sql = [
      { since: '24.5', sql: 'V24_5' },
      { since: '23.8', sql: 'V23_8' },
      { since: '24.1', sql: 'V24_1' },
    ]
    const v = parseVersion('24.3.0')
    expect(selectVersionedSql(sql, v)).toBe('V24_1')
  })
})

describe('versionMatchesRange', () => {
  it('matches when within range', () => {
    const v = parseVersion('24.3.1')
    expect(versionMatchesRange(v, '24.1', '24.5')).toBe(true)
  })

  it('does not match when below min', () => {
    const v = parseVersion('23.8.1')
    expect(versionMatchesRange(v, '24.1', undefined)).toBe(false)
  })

  it('does not match when at or above max (exclusive)', () => {
    const v = parseVersion('24.5.0')
    expect(versionMatchesRange(v, undefined, '24.5')).toBe(false)
  })

  it('matches when only min specified', () => {
    const v = parseVersion('25.0.0')
    expect(versionMatchesRange(v, '24.1', undefined)).toBe(true)
  })

  it('matches when only max specified', () => {
    const v = parseVersion('23.8.1')
    expect(versionMatchesRange(v, undefined, '24.1')).toBe(true)
  })

  it('matches when no bounds specified', () => {
    const v = parseVersion('24.3.1')
    expect(versionMatchesRange(v, undefined, undefined)).toBe(true)
  })
})

describe('SYSTEM_TABLE_INFO', () => {
  it('contains info for system.metric_log', () => {
    expect(SYSTEM_TABLE_INFO['system.metric_log']).toBeDefined()
    expect(SYSTEM_TABLE_INFO['system.metric_log'].requiresConfig).toBe(true)
  })

  it('contains info for system.zookeeper', () => {
    expect(SYSTEM_TABLE_INFO['system.zookeeper']).toBeDefined()
    expect(SYSTEM_TABLE_INFO['system.zookeeper'].description).toContain(
      'ZooKeeper'
    )
  })

  it('contains info for system.backup_log', () => {
    expect(SYSTEM_TABLE_INFO['system.backup_log']).toBeDefined()
    expect(SYSTEM_TABLE_INFO['system.backup_log'].minVersion?.major).toBe(22)
  })
})

describe('getTableInfoMessage', () => {
  it('returns description for known tables', () => {
    const msg = getTableInfoMessage('system.metric_log')
    expect(msg).toContain('metric_log')
  })

  it('returns generic message for unknown tables', () => {
    const msg = getTableInfoMessage('system.unknown_table')
    expect(msg).toContain('may require specific configuration')
  })
})

describe('checkTableHasData', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    restoreEnv(originalEnv)
    process.env.CLICKHOUSE_HOST = 'http://localhost:8123'
    process.env.CLICKHOUSE_USER = 'default'
    process.env.CLICKHOUSE_PASSWORD = ''
    resetEnvCache()
    clientPool.clear()
    mockCreateClient.mockReset()
    mockClientQuery.mockReset()
    mockCreateClient.mockReturnValue(mockClient)
    mockClientQuery.mockResolvedValue({
      json: () => Promise.resolve([{ has_data: 1 }]),
    })
  })

  afterAll(() => {
    restoreEnv(originalEnv)
  })

  it('returns true when the query reports rows present', async () => {
    const result = await checkTableHasData(0, 'system', 'query_log')
    expect(result).toBe(true)
  })

  it('returns false when the query reports no rows', async () => {
    mockClientQuery.mockResolvedValue({
      json: () => Promise.resolve([{ has_data: 0 }]),
    })

    const result = await checkTableHasData(0, 'system', 'query_log')
    expect(result).toBe(false)
  })

  it('returns "unknown" (not false) when the underlying client query throws', async () => {
    mockClientQuery.mockRejectedValue(new Error('timeout'))

    const result = await checkTableHasData(0, 'system', 'query_log')
    expect(result).toBe('unknown')
  })
})

describe('checkTableAvailability', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    restoreEnv(originalEnv)
    process.env.CLICKHOUSE_HOST = 'http://localhost:8123'
    process.env.CLICKHOUSE_USER = 'default'
    process.env.CLICKHOUSE_PASSWORD = ''
    resetEnvCache()
    clientPool.clear()
    clearTableCache()
    mockCreateClient.mockReset()
    mockClientQuery.mockReset()
    mockCreateClient.mockReturnValue(mockClient)
  })

  afterAll(() => {
    restoreEnv(originalEnv)
  })

  it('reports checkFailed (not a confirmed "does not exist") when the existence probe errors', async () => {
    mockClientQuery.mockRejectedValue(new Error('connection refused'))

    const result = await checkTableAvailability(0, 'system', 'backup_log')

    expect(result.exists).toBe(false)
    expect(result.checkFailed).toBe(true)
    expect(result.message).not.toContain('does not exist')
  })

  it('tells a user whose grants hide the table to grant it (#3895)', async () => {
    mockClientQuery.mockResolvedValue({
      json: () => Promise.resolve([{ count: '0', sentinel: '0' }]),
    })

    const result = await checkTableAvailability(0, 'system', 'backup_log')

    expect(result.exists).toBe(false)
    expect(result.checkFailed).toBe(true)
    expect(result.message).toBe(
      'Table system.backup_log is not visible to this user. Grant SHOW TABLES and SELECT ON system.backup_log to the monitoring user.'
    )
  })

  it('reports a confirmed missing table without checkFailed when the probe succeeds', async () => {
    mockClientQuery.mockResolvedValue({
      json: () => Promise.resolve([{ count: '0', sentinel: '1' }]),
    })

    const result = await checkTableAvailability(0, 'system', 'backup_log')

    expect(result.exists).toBe(false)
    expect(result.checkFailed).toBeUndefined()
    expect(result.message).toContain('does not exist')
  })

  it('reports checkFailed when the table exists but the has-data probe errors', async () => {
    // 1st call: checkTableExists (inside checkTableAvailability) — succeeds.
    mockClientQuery.mockResolvedValueOnce({
      json: () => Promise.resolve([{ count: '1' }]),
    })
    // 2nd call: checkTableHasData — the probe itself fails.
    mockClientQuery.mockRejectedValueOnce(new Error('timeout'))

    const result = await checkTableAvailability(0, 'system', 'backup_log')

    expect(result.exists).toBe(true)
    expect(result.hasData).toBe(false)
    expect(result.checkFailed).toBe(true)
  })

  // Regression for #3515: availability used to run its own uncached
  // system.tables probe on every call.
  it('shares the cached existence probe: two calls issue one system.tables query', async () => {
    mockClientQuery.mockImplementation(
      async ({ query }: { query: string }) => ({
        json: () =>
          Promise.resolve(
            query.includes('system.tables')
              ? [{ count: '1' }]
              : [{ has_data: 1 }]
          ),
      })
    )

    await checkTableAvailability(0, 'system', 'backup_log')
    await checkTableAvailability(0, 'system', 'backup_log')

    const existenceQueries = mockClientQuery.mock.calls.filter(([arg]) =>
      (arg as { query: string }).query.includes('system.tables')
    )
    expect(existenceQueries).toHaveLength(1)
  })

  it('rejects an unsafe identifier without issuing any query', async () => {
    await expect(
      checkTableAvailability(0, 'system', 'query_log; DROP TABLE x')
    ).rejects.toThrow(/Invalid ClickHouse identifier/)
    await expect(checkTableHasData(0, 'system', 'a`b')).rejects.toThrow(
      /Invalid ClickHouse identifier/
    )
    expect(mockClientQuery).not.toHaveBeenCalled()
  })

  it('backtick-quotes identifiers in the has-data query', async () => {
    mockClientQuery.mockResolvedValue({
      json: () => Promise.resolve([{ has_data: 1 }]),
    })

    await checkTableHasData(0, 'system', 'query_log')

    expect(mockClientQuery.mock.calls[0][0].query).toContain(
      'FROM `system`.`query_log`'
    )
  })
})

describe('getClickHouseVersion — L2 (KV) cache wiring (issue #2183)', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    restoreEnv(originalEnv)
    process.env.CLICKHOUSE_HOST = 'http://localhost:8123'
    process.env.CLICKHOUSE_USER = 'default'
    process.env.CLICKHOUSE_PASSWORD = ''
    resetEnvCache()
    clientPool.clear()
    clearVersionCache()
    setVersionCacheL2Provider(null)
    mockCreateClient.mockReset()
    mockClientQuery.mockReset()
    mockCreateClient.mockReturnValue(mockClient)
    mockClientQuery.mockResolvedValue({
      json: () => Promise.resolve([{ version: '24.3.1.1' }]),
    })
  })

  afterAll(() => {
    restoreEnv(originalEnv)
    setVersionCacheL2Provider(null)
  })

  it('returns the L2 cache hit without querying ClickHouse', async () => {
    const cached = parseVersion('23.8.0')
    setVersionCacheL2Provider(() => ({
      get: async () => cached,
      set: async () => {},
    }))

    const result = await getClickHouseVersion(0)

    expect(result).toEqual(cached)
    expect(mockClientQuery).not.toHaveBeenCalled()
  })

  it('queries ClickHouse and populates the L2 cache on an L2 miss', async () => {
    const setSpy = mock(async () => {})
    setVersionCacheL2Provider(() => ({
      get: async () => null,
      set: setSpy,
    }))

    const result = await getClickHouseVersion(0)

    expect(result).toEqual(parseVersion('24.3.1.1'))
    expect(mockClientQuery).toHaveBeenCalledTimes(1)
    expect(setSpy).toHaveBeenCalledTimes(1)
    const [hostId, version, ttlSeconds] = setSpy.mock.calls[0]
    expect(hostId).toBe(0)
    expect(version).toEqual(parseVersion('24.3.1.1'))
    expect(ttlSeconds).toBe(24 * 60 * 60) // 24h, matching the L1 TTL
  })

  it('degrades to L1-memory-only when no L2 provider is registered (Node/self-hosted path)', async () => {
    // No `setVersionCacheL2Provider` call — mirrors the Node/self-hosted
    // build, where `src/start.ts` never wires a provider because
    // `target().kv(...)` (or the resolved binding) is null.
    const first = await getClickHouseVersion(0)
    expect(first).toEqual(parseVersion('24.3.1.1'))
    expect(mockClientQuery).toHaveBeenCalledTimes(1)

    // Second call within the TTL window hits the L1 map, not ClickHouse again.
    const second = await getClickHouseVersion(0)
    expect(second).toEqual(parseVersion('24.3.1.1'))
    expect(mockClientQuery).toHaveBeenCalledTimes(1)
  })

  it('does not throw when the L2 provider rejects', async () => {
    setVersionCacheL2Provider(() => ({
      get: async () => {
        throw new Error('KV unavailable')
      },
      set: async () => {
        throw new Error('KV unavailable')
      },
    }))

    const result = await getClickHouseVersion(0)
    expect(result).toEqual(parseVersion('24.3.1.1'))
    expect(mockClientQuery).toHaveBeenCalledTimes(1)
  })
})

describe('probe lifecycle (issues #2946, #2953)', () => {
  const originalEnv = { ...process.env }
  // The module under test is loaded through a `?test=version` cache-buster, so
  // read both pool instances and assert on whichever one actually got leased.
  const leasedEntries = () => [
    ...Array.from(versionPool.values()),
    ...Array.from(clientPool.values()),
  ]
  const expectEveryClientReleased = () => {
    const entries = leasedEntries() as { inUse: number }[]
    expect(entries.length).toBeGreaterThan(0)
    expect(entries.map((entry) => entry.inUse)).toEqual(entries.map(() => 0))
  }

  beforeEach(() => {
    restoreEnv(originalEnv)
    process.env.CLICKHOUSE_HOST = 'http://localhost:8123'
    process.env.CLICKHOUSE_USER = 'default'
    process.env.CLICKHOUSE_PASSWORD = ''
    resetEnvCache()
    versionPool.clear()
    clientPool.clear()
    clearVersionCache()
    setVersionCacheL2Provider(null)
    mockCreateClient.mockReset()
    mockClientQuery.mockReset()
    mockCreateClient.mockReturnValue(mockClient)
    mockClientQuery.mockResolvedValue({
      json: () => Promise.resolve([{ version: '24.3.1.1' }]),
    })
  })

  afterAll(() => {
    restoreEnv(originalEnv)
  })

  // getClient() leases the pooled client (inUse++); without a matching
  // releaseClient the entry never drops back to 0, so cleanupStaleClients can
  // never reclaim it (issue #2946).
  it('releases the pooled client after a successful version probe', async () => {
    await getClickHouseVersion(0)

    expectEveryClientReleased()
  })

  it('releases the pooled client when the version probe throws', async () => {
    mockClientQuery.mockRejectedValue(new Error('connection refused'))

    expect(await getClickHouseVersion(0)).toBeNull()
    expectEveryClientReleased()
  })

  it('releases the pooled client after checkTableHasData', async () => {
    mockClientQuery.mockResolvedValue({
      json: () => Promise.resolve([{ has_data: 1 }]),
    })

    await checkTableHasData(0, 'system', 'query_log')

    expectEveryClientReleased()
  })

  // Concurrent callers on a cold isolate used to each fire their own
  // `SELECT version()` (issue #2953).
  it('runs one query for concurrent version probes of the same host', async () => {
    const results = await Promise.all([
      getClickHouseVersion(0),
      getClickHouseVersion(0),
      getClickHouseVersion(0),
    ])

    expect(results).toEqual([
      parseVersion('24.3.1.1'),
      parseVersion('24.3.1.1'),
      parseVersion('24.3.1.1'),
    ])
    expect(mockClientQuery).toHaveBeenCalledTimes(1)
  })

  it('clears the in-flight entry so a failed probe can be retried', async () => {
    mockClientQuery.mockRejectedValueOnce(new Error('connection refused'))

    expect(await getClickHouseVersion(0)).toBeNull()
    expect(mockClientQuery).toHaveBeenCalledTimes(1)

    expect(await getClickHouseVersion(0)).toEqual(parseVersion('24.3.1.1'))
    expect(mockClientQuery).toHaveBeenCalledTimes(2)
  })
})

function restoreEnv(saved: Record<string, string | undefined>): void {
  for (const key of Object.keys(process.env)) {
    if (!(key in saved)) delete process.env[key]
  }
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}
