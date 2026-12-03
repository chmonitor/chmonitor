// Dependency-free: imported by the client-bundled prompt, so no node:* imports.

/**
 * Max rows returned to the model by the freeform-SQL tools (`query`). Dedicated
 * tools cap independently (e.g. list_tables at 500 rows); this bounds
 * agent-authored SQL that has no LIMIT. Kept low because every row is paid for
 * in model input tokens. Mirrored (at 1000) in packages/mcp-server for its own
 * `query` tool (separate implementation, no shared code).
 */
export const MAX_QUERY_RESULT_ROWS = 200

/**
 * Rows kept for `query_and_visualize`: the rows render client-side in a chart,
 * so the model-facing row budget does not apply.
 */
export const MAX_VISUALIZATION_ROWS = 1000
