/**
 * Backend-agnostic conversation export.
 *
 * Works over the common {@link ConversationStore} read interface (`list` +
 * `get`), so every backend (D1, Postgres, memory, browser, AgentState) and any
 * future one is exportable without special-casing. Scoped to one user: the
 * store only ever returns that user's conversations.
 */

import type { ConversationStore } from './types'

import { mapWithPool } from '@/lib/peerdb/sweep-pool'

export const EXPORT_MAX_CONVERSATIONS = 1000

/**
 * Conversations fetched ahead of the consumer. The route streams one JSONL
 * line per pull, so a small page keeps memory bounded while overlapping the
 * per-conversation round-trips.
 */
const EXPORT_PREFETCH_PAGE = 8

export async function* exportConversationsJsonl(
  store: ConversationStore,
  userId: string,
  opts: { limit?: number; sinceMs?: number } = {}
): AsyncGenerator<string> {
  const metas = await store.list(
    userId,
    opts.limit ?? EXPORT_MAX_CONVERSATIONS,
    opts.sinceMs
  )
  for (let start = 0; start < metas.length; start += EXPORT_PREFETCH_PAGE) {
    const page = metas.slice(start, start + EXPORT_PREFETCH_PAGE)
    const outcomes = await mapWithPool(page, EXPORT_PREFETCH_PAGE, (meta) =>
      store.get(userId, meta.id)
    )
    for (const outcome of outcomes) {
      if (outcome.kind !== 'done' || !outcome.value) continue
      yield `${JSON.stringify(outcome.value)}\n`
    }
  }
}
