import { isAnalyticsConfigured, isAnalyticsEnabled } from './config'
import { describe, expect, test } from 'bun:test'

describe('isAnalyticsEnabled', () => {
  test('is disabled when no analytics key is configured', () => {
    expect(isAnalyticsConfigured(undefined)).toBe(false)
    expect(isAnalyticsEnabled({ key: undefined })).toBe(false)
    expect(isAnalyticsEnabled({ key: '   ' })).toBe(false)
  })

  test('is enabled with a key and no Do Not Track signal', () => {
    expect(isAnalyticsEnabled({ key: 'phc_test' })).toBe(true)
  })

  test('DO_NOT_TRACK disables analytics even with a key', () => {
    expect(isAnalyticsEnabled({ key: 'phc_test', envDoNotTrack: '1' })).toBe(
      false
    )
  })
})
