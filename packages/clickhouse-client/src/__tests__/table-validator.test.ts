import type { QueryConfigLike } from '@chm/sql-builder'

import {
  parseColumnCheck,
  parseTableFromSQL,
  validateTableExistence,
} from '../table-validator'

jest.mock('../table-existence-cache', () => ({
  tableExistenceCache: {
    checkTableExists: jest.fn(),
    checkColumnExists: jest.fn(),
  },
}))

describe('Table Validator', () => {
  describe('parseTableFromSQL', () => {
    it('should extract table names from simple FROM clause', () => {
      const sql =
        'SELECT * FROM system.backup_log WHERE status = "BACKUP_CREATED"'
      const result = parseTableFromSQL(sql)
      expect(result).toEqual(['system.backup_log'])
    })

    it('should extract multiple table names from JOINs', () => {
      const sql =
        'SELECT * FROM system.backup_log JOIN system.error_log ON true'
      const result = parseTableFromSQL(sql)
      expect(result).toEqual(['system.backup_log', 'system.error_log'])
    })

    it('should handle different JOIN types', () => {
      const sql = `
        SELECT * FROM system.backup_log b
        LEFT JOIN system.error_log e ON b.id = e.id
        RIGHT JOIN system.query_log q ON b.id = q.id
        INNER JOIN system.tables t ON b.database = t.database
        FULL OUTER JOIN system.parts p ON t.name = p.table
      `
      const result = parseTableFromSQL(sql)
      expect(result).toContain('system.backup_log')
      expect(result).toContain('system.error_log')
      expect(result).toContain('system.query_log')
      expect(result).toContain('system.tables')
      expect(result).toContain('system.parts')
    })

    it('should extract tables from EXISTS subqueries', () => {
      const sql = `
        SELECT * FROM system.tables t
        WHERE EXISTS (SELECT 1 FROM system.backup_log b WHERE b.name = t.name)
      `
      const result = parseTableFromSQL(sql)
      expect(result).toContain('system.tables')
      expect(result).toContain('system.backup_log')
    })

    it('should extract tables from IN subqueries', () => {
      const sql = `
        SELECT * FROM system.tables
        WHERE name IN (SELECT name FROM system.backup_log WHERE status = 'CREATED')
      `
      const result = parseTableFromSQL(sql)
      expect(result).toContain('system.tables')
      expect(result).toContain('system.backup_log')
    })

    it('should extract tables from CTE (WITH clause)', () => {
      const sql = `
        WITH recent_backups AS (
          SELECT * FROM system.backup_log WHERE start_time > now() - INTERVAL 1 DAY
        )
        SELECT * FROM recent_backups rb
        JOIN system.tables t ON rb.name = t.name
      `
      const result = parseTableFromSQL(sql)
      expect(result).toContain('system.backup_log')
      expect(result).toContain('system.tables')
    })

    it('should extract tables from INSERT statements', () => {
      const sql =
        'INSERT INTO system.monitoring_events (kind, actor) VALUES ("test", "user")'
      const result = parseTableFromSQL(sql)
      expect(result).toEqual(['system.monitoring_events'])
    })

    it('should extract tables from UPDATE statements', () => {
      const sql =
        'UPDATE system.monitoring_events SET actor = "new_user" WHERE kind = "test"'
      const result = parseTableFromSQL(sql)
      expect(result).toEqual(['system.monitoring_events'])
    })

    it('should extract tables from DELETE statements', () => {
      const sql = 'DELETE FROM system.monitoring_events WHERE kind = "test"'
      const result = parseTableFromSQL(sql)
      expect(result).toEqual(['system.monitoring_events'])
    })

    it('should handle case insensitive SQL', () => {
      const sql =
        'select * from System.BACKUP_LOG join system.error_log on true'
      const result = parseTableFromSQL(sql)
      expect(result).toContain('System.BACKUP_LOG')
      expect(result).toContain('system.error_log')
    })

    it('should handle SQL with newlines and extra whitespace', () => {
      const sql = `
        SELECT *
        FROM    system.backup_log
        WHERE   status = 'CREATED'
        ORDER BY start_time DESC
      `
      const result = parseTableFromSQL(sql)
      expect(result).toEqual(['system.backup_log'])
    })

    it('should not extract duplicates', () => {
      const sql = `
        SELECT * FROM system.backup_log b1
        JOIN system.backup_log b2 ON b1.id = b2.parent_id
      `
      const result = parseTableFromSQL(sql)
      expect(result).toEqual(['system.backup_log'])
    })

    it('should handle complex nested queries', () => {
      const sql = `
        WITH backup_summary AS (
          SELECT database, COUNT(*) as backup_count
          FROM system.backup_log
          WHERE status = 'CREATED'
        )
        SELECT t.name, bs.backup_count
        FROM system.tables t
        LEFT JOIN backup_summary bs ON t.database = bs.database
        WHERE EXISTS (
          SELECT 1 FROM system.parts p 
          WHERE p.database = t.database AND p.table = t.name
        )
      `
      const result = parseTableFromSQL(sql)
      expect(result).toContain('system.backup_log')
      expect(result).toContain('system.tables')
      expect(result).toContain('system.parts')
    })

    it('should extract table name from merge() table function', () => {
      const sql = "SELECT * FROM merge('system', '^query_log')"
      const result = parseTableFromSQL(sql)
      expect(result).toEqual(['system.query_log'])
    })

    it('should extract table name from merge() combined with a JOIN', () => {
      const sql = `
        SELECT * FROM merge('system', '^error_log') e
        JOIN system.tables t ON e.table = t.name
      `
      const result = parseTableFromSQL(sql)
      expect(result).toContain('system.error_log')
      expect(result).toContain('system.tables')
    })

    it('should not extract duplicates from repeated merge() calls to the same table', () => {
      const sql = `
        SELECT * FROM merge('system', '^query_log') q1
        JOIN merge('system', '^query_log') q2 ON q1.query_id = q2.query_id
      `
      const result = parseTableFromSQL(sql)
      expect(result).toEqual(['system.query_log'])
    })

    it('should handle empty SQL', () => {
      const sql = ''
      const result = parseTableFromSQL(sql)
      expect(result).toEqual([])
    })

    it('should handle SQL without database.table format', () => {
      const sql = 'SELECT * FROM some_view WHERE column = value'
      const result = parseTableFromSQL(sql)
      expect(result).toEqual([])
    })
  })

  describe('validateTableExistence', () => {
    beforeEach(() => {
      jest.clearAllMocks()
    })

    it('should return shouldProceed true when no tables to check', async () => {
      const config: QueryConfigLike = {
        name: 'test',
        sql: 'SELECT * FROM some_view', // No database.table pattern
        columns: ['name'],
        optional: false,
      }

      const result = await validateTableExistence(config, 0)
      expect(result.shouldProceed).toBe(true)
      expect(result.missingTables).toEqual([])
    })

    it('should use explicit tableCheck when provided', async () => {
      const { tableExistenceCache } = await import('../table-existence-cache')
      const mockCheckTableExists =
        tableExistenceCache.checkTableExists as jest.MockedFunction<
          typeof tableExistenceCache.checkTableExists
        >

      mockCheckTableExists.mockResolvedValue(false)

      const config: QueryConfigLike = {
        name: 'test',
        sql: 'SELECT * FROM system.backup_log',
        columns: ['name'],
        optional: true,
        tableCheck: 'system.backup_log',
      }

      const result = await validateTableExistence(config, 0)
      expect(result.shouldProceed).toBe(false)
      expect(result.missingTables).toEqual(['system.backup_log'])
      expect(mockCheckTableExists).toHaveBeenCalledWith(
        0,
        'system',
        'backup_log'
      )
    })

    it('should fallback to SQL parsing when tableCheck is not provided', async () => {
      const { tableExistenceCache } = await import('../table-existence-cache')
      const mockCheckTableExists =
        tableExistenceCache.checkTableExists as jest.MockedFunction<
          typeof tableExistenceCache.checkTableExists
        >

      mockCheckTableExists.mockResolvedValue(false)

      const config: QueryConfigLike = {
        name: 'test',
        sql: 'SELECT * FROM system.backup_log WHERE status = "BACKUP_CREATED"',
        columns: ['name'],
        optional: true,
      }

      const result = await validateTableExistence(config, 0)
      expect(result.shouldProceed).toBe(false)
      expect(result.missingTables).toEqual(['system.backup_log'])
      expect(mockCheckTableExists).toHaveBeenCalledWith(
        0,
        'system',
        'backup_log'
      )
    })

    describe('versioned entries with requires (no tableCheck)', () => {
      const exists = async (present: string[]) => {
        const { tableExistenceCache } = await import('../table-existence-cache')
        const probe =
          tableExistenceCache.checkTableExists as jest.MockedFunction<
            typeof tableExistenceCache.checkTableExists
          >
        probe.mockImplementation(async (_h, db, tbl) =>
          present.includes(`${db}.${tbl}`)
        )
        return probe
      }

      const config: QueryConfigLike = {
        name: 'test',
        sql: [
          { since: '23.8', sql: 'SELECT 1 FROM system.metric_log' },
          {
            since: '25.6',
            sql: 'SELECT 2 FROM system.asynchronous_metric_log',
            requires: ['system.asynchronous_metric_log'],
          },
        ],
      }

      it('does not demand a table that only a requires entry uses', async () => {
        const probe = await exists(['system.metric_log'])
        const result = await validateTableExistence(config, 0)
        expect(result.shouldProceed).toBe(true)
        expect(result.missingTables).toEqual([])
        expect(probe).not.toHaveBeenCalledWith(
          0,
          'system',
          'asynchronous_metric_log'
        )
      })

      it('still demands a requires table that a plain entry also uses', async () => {
        await exists(['system.metric_log'])
        const result = await validateTableExistence(
          {
            name: 'test',
            sql: [
              {
                since: '23.8',
                sql: 'SELECT 1 FROM system.asynchronous_metric_log',
              },
              {
                since: '25.6',
                sql: 'SELECT 2 FROM system.asynchronous_metric_log',
                requires: ['system.asynchronous_metric_log'],
              },
            ],
          },
          0
        )
        expect(result.shouldProceed).toBe(false)
        expect(result.missingTables).toEqual(['system.asynchronous_metric_log'])
      })

      it('still demands tables used by entries without requires', async () => {
        await exists([])
        const result = await validateTableExistence(config, 0)
        expect(result.shouldProceed).toBe(false)
        expect(result.missingTables).toEqual(['system.metric_log'])
      })
    })

    it('should tag a confirmed-missing table with reason "table_missing"', async () => {
      const { tableExistenceCache } = await import('../table-existence-cache')
      const mockCheckTableExists =
        tableExistenceCache.checkTableExists as jest.MockedFunction<
          typeof tableExistenceCache.checkTableExists
        >
      mockCheckTableExists.mockResolvedValue(false)

      const config: QueryConfigLike = {
        name: 'test',
        sql: 'SELECT * FROM system.backup_log',
        columns: ['name'],
        optional: true,
        tableCheck: 'system.backup_log',
      }

      const result = await validateTableExistence(config, 0)
      expect(result.reason).toBe('table_missing')
    })

    // Regression coverage for issue #2505: a transient probe failure
    // (network/timeout/auth) must never be reported the same as a
    // confirmed-missing table.
    it('should return shouldProceed false with reason "probe_failed" when the probe errors, without listing the table as missing', async () => {
      const { tableExistenceCache } = await import('../table-existence-cache')
      const mockCheckTableExists =
        tableExistenceCache.checkTableExists as jest.MockedFunction<
          typeof tableExistenceCache.checkTableExists
        >

      // Simulate a transient probe failure (checkTableExists resolves
      // 'unknown', not false, on a network/timeout/auth error).
      mockCheckTableExists.mockResolvedValue('unknown')

      const config: QueryConfigLike = {
        name: 'test',
        sql: 'SELECT * FROM system.backup_log',
        columns: ['name'],
        optional: true,
        tableCheck: 'system.backup_log',
      }

      const result = await validateTableExistence(config, 0)
      expect(result.shouldProceed).toBe(false)
      expect(result.reason).toBe('probe_failed')
      expect(result.missingTables).toEqual([])
      expect(result.error).toContain('system.backup_log')
    })

    it('runs the query for a table hidden by grants, so ClickHouse names the missing grant (#3895)', async () => {
      const { tableExistenceCache } = await import('../table-existence-cache')
      const mockCheckTableExists =
        tableExistenceCache.checkTableExists as jest.MockedFunction<
          typeof tableExistenceCache.checkTableExists
        >
      mockCheckTableExists.mockResolvedValue('hidden')

      const config: QueryConfigLike = {
        name: 'test',
        sql: 'SELECT * FROM system.backup_log',
        columns: ['name'],
        optional: true,
        tableCheck: 'system.backup_log',
      }

      const result = await validateTableExistence(config, 0)
      expect(result).toEqual({ shouldProceed: true, missingTables: [] })
    })

    it('should prioritize "probe_failed" over "table_missing" when some tables error and others are confirmed missing', async () => {
      const { tableExistenceCache } = await import('../table-existence-cache')
      const mockCheckTableExists =
        tableExistenceCache.checkTableExists as jest.MockedFunction<
          typeof tableExistenceCache.checkTableExists
        >

      mockCheckTableExists.mockImplementation(async (_hostId, _db, tbl) =>
        tbl === 'backup_log' ? 'unknown' : false
      )

      const config: QueryConfigLike = {
        name: 'test',
        sql: 'SELECT * FROM system.backup_log',
        columns: ['name'],
        optional: true,
        tableCheck: ['system.backup_log', 'system.error_log'],
      }

      const result = await validateTableExistence(config, 0)
      expect(result.shouldProceed).toBe(false)
      expect(result.reason).toBe('probe_failed')
    })

    it('should skip the query when columnCheck is missing on an existing table', async () => {
      const { tableExistenceCache } = await import('../table-existence-cache')
      const mockCheckTableExists =
        tableExistenceCache.checkTableExists as jest.MockedFunction<
          typeof tableExistenceCache.checkTableExists
        >
      const mockCheckColumnExists =
        tableExistenceCache.checkColumnExists as jest.MockedFunction<
          typeof tableExistenceCache.checkColumnExists
        >
      mockCheckTableExists.mockResolvedValue(true)
      mockCheckColumnExists.mockResolvedValue(false)

      const config: QueryConfigLike = {
        name: 'replication-lag-trend',
        sql: "SELECT max(CurrentMetric_ReplicasMaxAbsoluteDelay) FROM merge('system', '^metric_log')",
        optional: true,
        tableCheck: 'system.metric_log',
        columnCheck: 'system.metric_log.CurrentMetric_ReplicasMaxAbsoluteDelay',
      }

      const result = await validateTableExistence(config, 0)
      expect(result.shouldProceed).toBe(false)
      expect(result.reason).toBe('column_missing')
      expect(result.missingColumns).toEqual([
        'system.metric_log.CurrentMetric_ReplicasMaxAbsoluteDelay',
      ])
      expect(mockCheckColumnExists).toHaveBeenCalledWith(
        0,
        'system',
        'metric_log',
        'CurrentMetric_ReplicasMaxAbsoluteDelay'
      )
    })
  })

  describe('parseColumnCheck', () => {
    it('parses database.table.column', () => {
      expect(
        parseColumnCheck(
          'system.metric_log.CurrentMetric_ReplicasMaxAbsoluteDelay'
        )
      ).toEqual({
        database: 'system',
        table: 'metric_log',
        column: 'CurrentMetric_ReplicasMaxAbsoluteDelay',
      })
    })

    it('rejects a table-only name', () => {
      expect(parseColumnCheck('system.metric_log')).toBeNull()
    })
  })
})
