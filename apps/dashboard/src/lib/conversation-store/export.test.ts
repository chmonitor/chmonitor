import type { StoredConversation } from './types'

import { exportConversationsJsonl } from './export'
import { MemoryStore } from './memory-store'
import { beforeEach, describe, expect, test } from 'bun:test'

function conv(
  id: string,
  userId: string,
  updatedAt: number
): StoredConversation {
  return {
    id,
    userId,
    title: `t-${id}`,
    messageCount: 1,
    createdAt: 1,
    updatedAt,
    messages: [
      { id: `m-${id}`, role: 'user', parts: [{ type: 'text', text: id }] },
    ],
  }
}

async function collect(gen: AsyncGenerator<string>): Promise<string[]> {
  const out: string[] = []
  for await (const line of gen) out.push(line)
  return out
}

/** MemoryStore that records how many `get` calls overlap. */
class InstrumentedStore extends MemoryStore {
  calls = 0
  inFlight = 0
  maxInFlight = 0

  override async get(
    userId: string,
    conversationId: string
  ): Promise<StoredConversation | null> {
    this.calls += 1
    this.inFlight += 1
    this.maxInFlight = Math.max(this.maxInFlight, this.inFlight)
    try {
      await new Promise((resolve) => setTimeout(resolve, 5))
      return await super.get(userId, conversationId)
    } finally {
      this.inFlight -= 1
    }
  }
}

describe('exportConversationsJsonl', () => {
  const store = new MemoryStore()
  beforeEach(() => MemoryStore.clearAll())

  test('empty store yields nothing', async () => {
    expect(await collect(exportConversationsJsonl(store, 'u1'))).toEqual([])
  })

  test('one valid JSON line per conversation with messages intact', async () => {
    await store.upsert(conv('a', 'u1', 10))
    await store.upsert(conv('b', 'u1', 20))
    const lines = await collect(exportConversationsJsonl(store, 'u1'))
    expect(lines).toHaveLength(2)
    for (const l of lines) expect(l.endsWith('\n')).toBe(true)
    const parsed = lines.map((l) => JSON.parse(l) as StoredConversation)
    expect(parsed.map((p) => p.id)).toEqual(['b', 'a'])
    expect(parsed[0].messages[0].parts[0]).toEqual({ type: 'text', text: 'b' })
  })

  test("never includes another user's conversations", async () => {
    await store.upsert(conv('mine', 'u1', 10))
    await store.upsert(conv('theirs', 'u2', 20))
    const parsed = (await collect(exportConversationsJsonl(store, 'u1'))).map(
      (l) => JSON.parse(l) as StoredConversation
    )
    expect(parsed.map((p) => p.id)).toEqual(['mine'])
  })

  test('sinceMs applies the retention cutoff', async () => {
    await store.upsert(conv('old', 'u1', 5))
    await store.upsert(conv('new', 'u1', 50))
    const lines = await collect(
      exportConversationsJsonl(store, 'u1', { sinceMs: 10 })
    )
    expect(lines.map((l) => JSON.parse(l).id)).toEqual(['new'])
  })

  test('fetches every conversation once, in list order, with overlap', async () => {
    const instrumented = new InstrumentedStore()
    for (let i = 0; i < 10; i++) {
      await instrumented.upsert(conv(`c${i}`, 'u1', i))
    }
    const expectedIds = (await instrumented.list('u1', 100)).map((m) => m.id)

    const lines = await collect(exportConversationsJsonl(instrumented, 'u1'))

    expect(instrumented.calls).toBe(10)
    expect(instrumented.maxInFlight).toBeGreaterThan(1)
    expect(lines.map((l) => (JSON.parse(l) as StoredConversation).id)).toEqual(
      expectedIds
    )
  })
})
