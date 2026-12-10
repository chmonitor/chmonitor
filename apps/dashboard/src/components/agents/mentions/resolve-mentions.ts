import type { Mention, SlashCommand } from './types'

import { apiFetch } from '@/lib/swr/api-fetch'

interface ResolveOptions {
  hostId: number
}

interface ColumnRow {
  name: string
  type: string
  default_kind: string
  comment: string
}

/**
 * Fetches column metadata for a table from the explorer API and returns it as a formatted string.
 *
 * @param database - The database name containing the table
 * @param table - The table name to fetch columns for
 * @param hostId - The identifier of the host to query
 * @returns A comma-separated string of column definitions where each entry is `name type` optionally followed by `-- comment`; returns an empty string if no columns are available or the request fails
 */
async function fetchTableSchema(
  database: string,
  table: string,
  hostId: number
): Promise<string> {
  try {
    const url = `/api/v1/explorer/columns?hostId=${hostId}&database=${encodeURIComponent(database)}&table=${encodeURIComponent(table)}`
    const res = await apiFetch(url)
    if (!res.ok) return ''

    const json = (await res.json()) as { data?: ColumnRow[] }
    const rows: ColumnRow[] = json?.data ?? []
    if (rows.length === 0) return ''

    const cols = rows
      .map((r) => {
        const parts = [r.name, r.type]
        if (r.comment) parts.push(`-- ${r.comment}`)
        return parts.join(' ')
      })
      .join(', ')

    return cols
  } catch {
    return ''
  }
}

/** Unique key for a (database, table) pair; the separator cannot appear in an identifier. */
function tableKey(database: string, table: string): string {
  return `${database}\u0000${table}`
}

export async function resolveMentionContext(
  mentions: Mention[],
  slashCommand: SlashCommand | null,
  userText: string,
  options: ResolveOptions
): Promise<string> {
  const { hostId } = options

  // Dedupe by (database, table) so a repeated mention costs one request, and
  // resolve every unique schema in parallel instead of one serial round-trip
  // per mention.
  const uniqueTables = new Map<string, { database: string; table: string }>()
  for (const mention of mentions) {
    if (mention.type === 'table' && mention.database && mention.table) {
      uniqueTables.set(tableKey(mention.database, mention.table), {
        database: mention.database,
        table: mention.table,
      })
    }
  }
  const schemaByTable = new Map(
    await Promise.all(
      [...uniqueTables].map(async ([key, { database, table }]) => {
        const schema = await fetchTableSchema(database, table, hostId)
        return [key, schema] as const
      })
    )
  )

  // Build the sections in the original mention order from the resolved map.
  const contextSections: string[] = []

  for (const mention of mentions) {
    if (mention.type === 'table' && mention.database && mention.table) {
      const schema = schemaByTable.get(
        tableKey(mention.database, mention.table)
      )
      if (schema) {
        contextSections.push(
          `[Context: ${mention.value} schema]\nColumns: ${schema}`
        )
      }
    } else if (mention.type === 'resource') {
      contextSections.push(`[Context: System resource "${mention.label}"]`)
    } else if (mention.type === 'skill') {
      contextSections.push(`[Context: Using skill "${mention.label}"]`)
    }
  }

  const contextBlock =
    contextSections.length > 0 ? `${contextSections.join('\n\n')}\n\n` : ''

  const messageBody = `${contextBlock}${userText}`

  if (slashCommand?.promptTemplate) {
    return `${slashCommand.promptTemplate}${messageBody}`
  }

  return messageBody
}
