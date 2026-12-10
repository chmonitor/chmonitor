import {
  buildNodeEnv,
  HOSTED_TELEMETRY_BUILD_FLAG,
  HOSTED_TELEMETRY_ENV_KEYS,
} from './build-node-env'
import { describe, expect, test } from 'bun:test'

// One value per key the filter drops. The drift test below forces this fixture
// to list every key in HOSTED_TELEMETRY_ENV_KEYS, so a new telemetry key cannot
// be added to the filter without also being covered here.
const HOSTED_TELEMETRY: Record<string, string> = {
  CHM_ANALYTICS_KEY: 'phc_hosted',
  CHM_SENTRY_DSN: 'https://key@duyet.bugsink.com/1',
  VITE_ANALYTICS_KEY: 'phc_hosted',
  VITE_SENTRY_DSN: 'https://key@duyet.bugsink.com/1',
}

describe('buildNodeEnv', () => {
  test('the fixture covers every key the filter drops', () => {
    expect(Object.keys(HOSTED_TELEMETRY).sort()).toEqual(
      [...HOSTED_TELEMETRY_ENV_KEYS].sort()
    )
  })

  test('drops every hosted telemetry key and keeps the rest', () => {
    const env = buildNodeEnv({
      ...HOSTED_TELEMETRY,
      PATH: '/usr/bin',
      BUILD_TARGET: 'node',
    })

    for (const key of HOSTED_TELEMETRY_ENV_KEYS) {
      expect(env[key]).toBeUndefined()
    }
    expect(env.PATH).toBe('/usr/bin')
    expect(env.BUILD_TARGET).toBe('node')
  })

  test('keeps the keys when the build explicitly opts in', () => {
    const env = buildNodeEnv({
      ...HOSTED_TELEMETRY,
      [HOSTED_TELEMETRY_BUILD_FLAG]: 'true',
    })

    for (const key of HOSTED_TELEMETRY_ENV_KEYS) {
      expect(env[key]).toBe(HOSTED_TELEMETRY[key])
    }
  })

  test('opts in only on the exact value "true"', () => {
    const env = buildNodeEnv({
      ...HOSTED_TELEMETRY,
      [HOSTED_TELEMETRY_BUILD_FLAG]: '1',
    })

    for (const key of HOSTED_TELEMETRY_ENV_KEYS) {
      expect(env[key]).toBeUndefined()
    }
  })
})
