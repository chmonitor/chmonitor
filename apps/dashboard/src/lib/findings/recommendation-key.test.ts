/**
 * Tests for the recommendation identity key: the same recommendation keeps its
 * key across advisor reruns even when its numbers move, while host, category
 * and wording still separate different recommendations.
 */

import { recommendationKey } from './recommendation-key'
import { describe, expect, test } from 'bun:test'

const base = {
  hostId: 0,
  category: 'usage',
  title: 'Unused table db.orders',
  detail: 'orders has 12 GiB of parts and 3 queries per day',
}

describe('recommendationKey', () => {
  test('is deterministic', () => {
    expect(recommendationKey(base)).toBe(recommendationKey({ ...base }))
  })

  test('keeps the key when metric values change between runs', () => {
    const rerun = {
      ...base,
      detail: 'orders has 15 GiB of parts and 1 queries per day',
    }
    expect(recommendationKey(rerun)).toBe(recommendationKey(base))
  })

  test('normalizes durations, decimals and percentages', () => {
    const slow = { ...base, detail: undefined }
    expect(recommendationKey({ ...slow, title: 'Slow merge taking 5s' })).toBe(
      recommendationKey({ ...slow, title: 'Slow merge taking 250 ms' })
    )
    expect(recommendationKey({ ...slow, title: 'Cache hit ratio 42.5%' })).toBe(
      recommendationKey({ ...slow, title: 'Cache hit ratio 43%' })
    )
  })

  test('separates hosts', () => {
    expect(recommendationKey({ ...base, hostId: 1 })).not.toBe(
      recommendationKey(base)
    )
  })

  test('separates categories', () => {
    expect(recommendationKey({ ...base, category: 'ttl' })).not.toBe(
      recommendationKey(base)
    )
  })

  test('ignores padding, case in category and whitespace differences', () => {
    const messy = {
      ...base,
      category: ' Usage ',
      title: '  Unused   table\tdb.orders ',
      detail: 'orders has 12 GiB\nof parts',
    }
    expect(recommendationKey(messy)).toBe(
      recommendationKey({ ...base, detail: 'orders has 12 GiB of parts' })
    )
  })

  test('a changed sentence is a different recommendation', () => {
    expect(
      recommendationKey({ ...base, title: 'Drop unused projection p' })
    ).not.toBe(recommendationKey({ ...base, title: 'Add projection p' }))
  })

  test('a changed detail is a different recommendation', () => {
    expect(recommendationKey({ ...base, detail: 'another table' })).not.toBe(
      recommendationKey(base)
    )
  })

  test('key is bounded and opaque', () => {
    expect(recommendationKey(base)).toMatch(/^rec:0:[0-9a-f]{8}$/)
  })

  // Collision note: numbers are stripped on purpose, so two recommendations
  // that differ only by a numeric suffix collapse into one identity. That is
  // the documented trade-off of a text-only key; the lifecycle build plan is
  // meant to widen identity with a structured target object.
  test('collides when only a number differs (documented trade-off)', () => {
    expect(
      recommendationKey({ ...base, title: 'Drop table t1', detail: undefined })
    ).toBe(
      recommendationKey({ ...base, title: 'Drop table t2', detail: undefined })
    )
  })
})
