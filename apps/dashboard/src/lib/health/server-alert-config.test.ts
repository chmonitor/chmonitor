import {
  __resetMatrixConfigWarningsForTests,
  DEFAULT_SLACK_COOLDOWN_MS,
  getPeerDBApiCriticalAfterMs,
  getServerAlertConfig,
  getServerAlertCooldownConfig,
  getServerChannelSettings,
  getServerEmailConfig,
  getServerHysteresisConfig,
  getServerMatrixConfig,
  getServerMaxPerDestination,
  getServerMutedRules,
  getServerNtfyConfig,
  getServerOpsgenieConfig,
  getServerPushoverConfig,
  getServerRepeatBackoffMaxMs,
  getServerRepeatMinDeltaConfig,
  getServerSlackCooldownMs,
  getServerSlackSummaryRules,
  getServerTelegramConfig,
  getServerTwilioConfig,
  isAnyAlertChannelEnabled,
  parseAlertIdentity,
  parseAlertMetadata,
  perRuleEnvBaseId,
  resolvePerRuleOverride,
} from './server-alert-config'
import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { PEERDB_ALERT_RULE_IDS } from '@/lib/peerdb/alert-rule-ids'

const ENV_KEYS = [
  'HEALTH_ALERT_ENABLED',
  'HEALTH_ALERT_WEBHOOK_URL',
  'HEALTH_ALERT_MIN_SEVERITY',
] as const

const EMAIL_ENV_KEYS = [
  'HEALTH_ALERT_EMAIL_ENABLED',
  'HEALTH_ALERT_EMAIL_TO',
  'HEALTH_ALERT_EMAIL_FROM',
  'HEALTH_ALERT_EMAIL_PROVIDER_URL',
] as const

describe('getServerAlertConfig', () => {
  let saved: Record<string, string | undefined> = {}

  beforeEach(() => {
    // Save current values so we can restore them after each test
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    // Restore original env state
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = saved[key]
      }
    }
    saved = {}
  })

  it('returns defaults when no env vars are set', () => {
    const config = getServerAlertConfig()

    expect(config.webhookEnabled).toBe(false)
    expect(config.webhookUrl).toBe('')
    // Invalid/missing env defaults to 'warning' in getServerAlertConfig
    expect(config.minSeverity).toBe('warning')
    // Server-side always overrides browserNotificationsEnabled to false
    expect(config.browserNotificationsEnabled).toBe(false)
  })

  it('sets webhookEnabled=true when HEALTH_ALERT_ENABLED is "true"', () => {
    process.env.HEALTH_ALERT_ENABLED = 'true'

    const config = getServerAlertConfig()

    expect(config.webhookEnabled).toBe(true)
  })

  it('keeps webhookEnabled=false when HEALTH_ALERT_ENABLED is "false"', () => {
    process.env.HEALTH_ALERT_ENABLED = 'false'

    const config = getServerAlertConfig()

    expect(config.webhookEnabled).toBe(false)
  })

  it('stays off when nothing is set', () => {
    expect(getServerAlertConfig().webhookEnabled).toBe(false)
  })

  it('defaults on when only the webhook URL is set', () => {
    process.env.HEALTH_ALERT_WEBHOOK_URL = 'https://hooks.slack.com/test'
    expect(getServerAlertConfig().webhookEnabled).toBe(true)
  })

  it('stays disabled when the URL is set but the flag is explicitly false-like', () => {
    process.env.HEALTH_ALERT_WEBHOOK_URL = 'https://hooks.slack.com/test'
    for (const v of ['false', '0', 'No', 'OFF']) {
      process.env.HEALTH_ALERT_ENABLED = v
      expect(getServerAlertConfig().webhookEnabled).toBe(false)
    }
  })

  it('parses true-like values leniently', () => {
    for (const v of ['1', 'yes', 'ON', 'True']) {
      process.env.HEALTH_ALERT_ENABLED = v
      expect(getServerAlertConfig().webhookEnabled).toBe(true)
    }
  })

  it('explicit true without a URL keeps the flag true (URL still required to send)', () => {
    process.env.HEALTH_ALERT_ENABLED = 'true'
    const config = getServerAlertConfig()
    expect(config.webhookEnabled).toBe(true)
    expect(config.webhookUrl).toBe('')
  })

  it('treats an unrecognised flag value as unset', () => {
    process.env.HEALTH_ALERT_ENABLED = 'maybe'
    expect(getServerAlertConfig().webhookEnabled).toBe(false)
    process.env.HEALTH_ALERT_WEBHOOK_URL = 'https://hooks.slack.com/test'
    expect(getServerAlertConfig().webhookEnabled).toBe(true)
  })

  it('trims leading and trailing whitespace from webhook URL', () => {
    process.env.HEALTH_ALERT_WEBHOOK_URL = '  https://hooks.slack.com/test  '

    const config = getServerAlertConfig()

    expect(config.webhookUrl).toBe('https://hooks.slack.com/test')
  })

  it('sets webhookUrl to empty string when env var is an empty string', () => {
    process.env.HEALTH_ALERT_WEBHOOK_URL = ''

    const config = getServerAlertConfig()

    expect(config.webhookUrl).toBe('')
  })

  it('sets webhookUrl to empty string when env var is only whitespace', () => {
    process.env.HEALTH_ALERT_WEBHOOK_URL = '   '

    const config = getServerAlertConfig()

    expect(config.webhookUrl).toBe('')
  })

  it('parses minSeverity "critical" correctly', () => {
    process.env.HEALTH_ALERT_MIN_SEVERITY = 'critical'

    const config = getServerAlertConfig()

    expect(config.minSeverity).toBe('critical')
  })

  it('parses minSeverity "warning" correctly', () => {
    process.env.HEALTH_ALERT_MIN_SEVERITY = 'warning'

    const config = getServerAlertConfig()

    expect(config.minSeverity).toBe('warning')
  })

  it('falls back to "warning" for an invalid minSeverity value', () => {
    process.env.HEALTH_ALERT_MIN_SEVERITY = 'info'

    const config = getServerAlertConfig()

    expect(config.minSeverity).toBe('warning')
  })

  it('falls back to "warning" for an empty minSeverity env var', () => {
    process.env.HEALTH_ALERT_MIN_SEVERITY = ''

    const config = getServerAlertConfig()

    expect(config.minSeverity).toBe('warning')
  })

  it('always returns browserNotificationsEnabled=false regardless of any default', () => {
    // No env vars set — server-side must override regardless of DEFAULT_ALERT_SETTINGS
    const config = getServerAlertConfig()

    expect(config.browserNotificationsEnabled).toBe(false)
  })

  it('returns a complete AlertSettings shape with all required fields', () => {
    process.env.HEALTH_ALERT_ENABLED = 'true'
    process.env.HEALTH_ALERT_WEBHOOK_URL = 'https://example.com/hook'
    process.env.HEALTH_ALERT_MIN_SEVERITY = 'critical'

    const config = getServerAlertConfig()

    expect(config).toEqual({
      webhookEnabled: true,
      webhookUrl: 'https://example.com/hook',
      healthchecksUrl: '',
      minSeverity: 'critical',
      browserNotificationsEnabled: false,
    })
  })
})

const CHANNEL_ENV_KEYS = [
  'HEALTH_ALERT_WEBHOOK_ENABLED',
  'HEALTH_ALERT_WEBHOOK_MIN_SEVERITY',
  'HEALTH_ALERT_PAGERDUTY_ENABLED',
  'HEALTH_ALERT_PAGERDUTY_MIN_SEVERITY',
  'HEALTH_ALERT_TELEGRAM_MIN_SEVERITY',
] as const

describe('getServerChannelSettings (#2661)', () => {
  let saved: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of CHANNEL_ENV_KEYS) {
      saved[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of CHANNEL_ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
    saved = {}
  })

  it('returns an empty map when no per-channel env vars are set', () => {
    expect(getServerChannelSettings()).toEqual({})
  })

  it('parses per-channel enabled + minSeverity, ignoring junk', () => {
    process.env.HEALTH_ALERT_WEBHOOK_ENABLED = 'false'
    process.env.HEALTH_ALERT_PAGERDUTY_MIN_SEVERITY = 'warning'
    process.env.HEALTH_ALERT_TELEGRAM_MIN_SEVERITY = 'nonsense'

    expect(getServerChannelSettings()).toEqual({
      webhook: { enabled: false },
      pagerduty: { minSeverity: 'warning' },
    })
  })

  it('combines both fields for one channel', () => {
    process.env.HEALTH_ALERT_WEBHOOK_ENABLED = 'true'
    process.env.HEALTH_ALERT_WEBHOOK_MIN_SEVERITY = 'critical'

    expect(getServerChannelSettings()).toEqual({
      webhook: { enabled: true, minSeverity: 'critical' },
    })
  })
})

const OPSGENIE_ENV_KEYS = [
  'HEALTH_ALERT_OPSGENIE_API_KEY',
  'HEALTH_ALERT_OPSGENIE_REGION',
] as const

describe('getServerOpsgenieConfig', () => {
  let saved: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of OPSGENIE_ENV_KEYS) {
      saved[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of OPSGENIE_ENV_KEYS) {
      if (saved[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = saved[key]
      }
    }
    saved = {}
  })

  it('returns null when no API key is configured (fail-open)', () => {
    expect(getServerOpsgenieConfig()).toBeNull()
  })

  it('returns null when the API key is only whitespace', () => {
    process.env.HEALTH_ALERT_OPSGENIE_API_KEY = '   '
    expect(getServerOpsgenieConfig()).toBeNull()
  })

  it('trims the API key and defaults region to "us"', () => {
    process.env.HEALTH_ALERT_OPSGENIE_API_KEY = '  my-key  '
    expect(getServerOpsgenieConfig()).toEqual({
      apiKey: 'my-key',
      region: 'us',
    })
  })

  it('reads region "eu" case-insensitively', () => {
    process.env.HEALTH_ALERT_OPSGENIE_API_KEY = 'my-key'
    process.env.HEALTH_ALERT_OPSGENIE_REGION = 'EU'
    expect(getServerOpsgenieConfig()?.region).toBe('eu')
  })

  it('falls back to "us" for an invalid region value', () => {
    process.env.HEALTH_ALERT_OPSGENIE_API_KEY = 'my-key'
    process.env.HEALTH_ALERT_OPSGENIE_REGION = 'apac'
    expect(getServerOpsgenieConfig()?.region).toBe('us')
  })
})

describe('getServerEmailConfig', () => {
  let saved: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of EMAIL_ENV_KEYS) {
      saved[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of EMAIL_ENV_KEYS) {
      if (saved[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = saved[key]
      }
    }
    saved = {}
  })

  it('returns null when no env vars are set (fail-open)', () => {
    expect(getServerEmailConfig()).toBeNull()
  })

  it('defaults on when provider URL, from and to are set', () => {
    process.env.HEALTH_ALERT_EMAIL_TO = 'ops@example.com'
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'mailgun://key@example.com'

    expect(getServerEmailConfig()).not.toBeNull()
  })

  it('returns null when configured but HEALTH_ALERT_EMAIL_ENABLED is false-like', () => {
    process.env.HEALTH_ALERT_EMAIL_TO = 'ops@example.com'
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'mailgun://key@example.com'
    for (const v of ['false', '0', 'no', 'OFF']) {
      process.env.HEALTH_ALERT_EMAIL_ENABLED = v
      expect(getServerEmailConfig()).toBeNull()
    }
  })

  it('stays off with only the provider URL set (needs from + to)', () => {
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'mailgun://key@example.com'
    expect(getServerEmailConfig()).toBeNull()
  })

  it('returns null when enabled but the provider URL is missing', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_TO = 'ops@example.com'
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'

    expect(getServerEmailConfig()).toBeNull()
  })

  it('returns null when the provider URL scheme is unrecognized', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_TO = 'ops@example.com'
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'https://example.com/hook'

    expect(getServerEmailConfig()).toBeNull()
  })

  it('returns null when enabled but "from" is missing', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_TO = 'ops@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'sendgrid://key'

    expect(getServerEmailConfig()).toBeNull()
  })

  it('returns null when enabled but there are no recipients', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'sendgrid://key'

    expect(getServerEmailConfig()).toBeNull()
  })

  it('returns null when recipients are only whitespace/commas', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_TO = ' , , '
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'sendgrid://key'

    expect(getServerEmailConfig()).toBeNull()
  })

  it('parses a fully configured mailgun setup', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_TO = 'ops@example.com, oncall@example.com'
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'mailgun://key@mg.example.com'

    expect(getServerEmailConfig()).toEqual({
      provider: 'mailgun',
      from: 'alerts@example.com',
      to: ['ops@example.com', 'oncall@example.com'],
    })
  })

  it('parses a fully configured sendgrid setup', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_TO = 'ops@example.com'
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'sendgrid://key'

    expect(getServerEmailConfig()).toEqual({
      provider: 'sendgrid',
      from: 'alerts@example.com',
      to: ['ops@example.com'],
    })
  })

  it('parses a fully configured smtp(s) setup', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_TO = 'ops@example.com'
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL =
      'smtps://user:pass@smtp.example.com:465'

    expect(getServerEmailConfig()).toEqual({
      provider: 'smtp',
      from: 'alerts@example.com',
      to: ['ops@example.com'],
    })
  })

  it('trims whitespace around recipients and from address', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_TO =
      '  ops@example.com  ,  oncall@example.com  '
    process.env.HEALTH_ALERT_EMAIL_FROM = '  alerts@example.com  '
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'sendgrid://key'

    expect(getServerEmailConfig()).toEqual({
      provider: 'sendgrid',
      from: 'alerts@example.com',
      to: ['ops@example.com', 'oncall@example.com'],
    })
  })

  it('does not change getServerAlertConfig behaviour when email env vars are set', () => {
    process.env.HEALTH_ALERT_EMAIL_ENABLED = 'true'
    process.env.HEALTH_ALERT_EMAIL_TO = 'ops@example.com'
    process.env.HEALTH_ALERT_EMAIL_FROM = 'alerts@example.com'
    process.env.HEALTH_ALERT_EMAIL_PROVIDER_URL = 'sendgrid://key'

    const config = getServerAlertConfig()

    expect(config).toEqual({
      webhookEnabled: false,
      webhookUrl: '',
      healthchecksUrl: '',
      minSeverity: 'warning',
      browserNotificationsEnabled: false,
    })
  })
})

const TELEGRAM_ENV_KEYS = [
  'HEALTH_ALERT_TELEGRAM_BOT_TOKEN',
  'HEALTH_ALERT_TELEGRAM_CHAT_ID',
] as const

describe('getServerTelegramConfig', () => {
  const original: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of TELEGRAM_ENV_KEYS) {
      original[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of TELEGRAM_ENV_KEYS) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
  })

  it('returns null when neither var is set', () => {
    expect(getServerTelegramConfig()).toBeNull()
  })

  it('returns null when only the bot token is set', () => {
    process.env.HEALTH_ALERT_TELEGRAM_BOT_TOKEN = '123:ABC'
    expect(getServerTelegramConfig()).toBeNull()
  })

  it('returns null when only the chat id is set', () => {
    process.env.HEALTH_ALERT_TELEGRAM_CHAT_ID = '-100'
    expect(getServerTelegramConfig()).toBeNull()
  })

  it('returns null when a var is whitespace-only', () => {
    process.env.HEALTH_ALERT_TELEGRAM_BOT_TOKEN = '   '
    process.env.HEALTH_ALERT_TELEGRAM_CHAT_ID = '-100'
    expect(getServerTelegramConfig()).toBeNull()
  })

  it('trims and returns both values when set', () => {
    process.env.HEALTH_ALERT_TELEGRAM_BOT_TOKEN = '  123:ABC  '
    process.env.HEALTH_ALERT_TELEGRAM_CHAT_ID = '  -100  '
    expect(getServerTelegramConfig()).toEqual({
      botToken: '123:ABC',
      chatId: '-100',
    })
  })
})

const NTFY_ENV_KEYS = [
  'HEALTH_ALERT_NTFY_URL',
  'HEALTH_ALERT_NTFY_TOKEN',
] as const

describe('getServerNtfyConfig', () => {
  const original: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of NTFY_ENV_KEYS) {
      original[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of NTFY_ENV_KEYS) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
  })

  it('returns null when the URL is not set', () => {
    expect(getServerNtfyConfig()).toBeNull()
  })

  it('returns null when the URL is whitespace-only', () => {
    process.env.HEALTH_ALERT_NTFY_URL = '   '
    expect(getServerNtfyConfig()).toBeNull()
  })

  it('returns the URL alone when no token is set', () => {
    process.env.HEALTH_ALERT_NTFY_URL = '  https://ntfy.sh/my-topic  '
    expect(getServerNtfyConfig()).toEqual({ url: 'https://ntfy.sh/my-topic' })
  })

  it('trims and returns URL + token when both set', () => {
    process.env.HEALTH_ALERT_NTFY_URL = '  https://ntfy.sh/my-topic  '
    process.env.HEALTH_ALERT_NTFY_TOKEN = '  tk_secret  '
    expect(getServerNtfyConfig()).toEqual({
      url: 'https://ntfy.sh/my-topic',
      token: 'tk_secret',
    })
  })
})

const TWILIO_ENV_KEYS = [
  'HEALTH_ALERT_TWILIO_ACCOUNT_SID',
  'HEALTH_ALERT_TWILIO_AUTH_TOKEN',
  'HEALTH_ALERT_TWILIO_FROM',
  'HEALTH_ALERT_TWILIO_TO',
  'HEALTH_ALERT_TWILIO_MIN_SEVERITY',
] as const

describe('getServerTwilioConfig', () => {
  const original: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of TWILIO_ENV_KEYS) {
      original[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of TWILIO_ENV_KEYS) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
  })

  it('returns null when nothing is set', () => {
    expect(getServerTwilioConfig()).toBeNull()
  })

  function setAllExcept(missing: (typeof TWILIO_ENV_KEYS)[number]) {
    if (missing !== 'HEALTH_ALERT_TWILIO_ACCOUNT_SID') {
      process.env.HEALTH_ALERT_TWILIO_ACCOUNT_SID = 'ACtest1234'
    }
    if (missing !== 'HEALTH_ALERT_TWILIO_AUTH_TOKEN') {
      process.env.HEALTH_ALERT_TWILIO_AUTH_TOKEN = 'secret-token'
    }
    if (missing !== 'HEALTH_ALERT_TWILIO_FROM') {
      process.env.HEALTH_ALERT_TWILIO_FROM = '+15557654321'
    }
    if (missing !== 'HEALTH_ALERT_TWILIO_TO') {
      process.env.HEALTH_ALERT_TWILIO_TO = '+15551234567'
    }
  }

  it('returns null when the account SID is missing', () => {
    setAllExcept('HEALTH_ALERT_TWILIO_ACCOUNT_SID')
    expect(getServerTwilioConfig()).toBeNull()
  })

  it('returns null when the auth token is missing', () => {
    setAllExcept('HEALTH_ALERT_TWILIO_AUTH_TOKEN')
    expect(getServerTwilioConfig()).toBeNull()
  })

  it('returns null when the from number is missing', () => {
    setAllExcept('HEALTH_ALERT_TWILIO_FROM')
    expect(getServerTwilioConfig()).toBeNull()
  })

  it('returns null when no recipient is configured', () => {
    setAllExcept('HEALTH_ALERT_TWILIO_TO')
    expect(getServerTwilioConfig()).toBeNull()
  })

  it('returns null when HEALTH_ALERT_TWILIO_TO is blank/comma-only', () => {
    setAllExcept('HEALTH_ALERT_TWILIO_TO')
    process.env.HEALTH_ALERT_TWILIO_TO = ' , , '
    expect(getServerTwilioConfig()).toBeNull()
  })

  it('defaults minSeverity to critical when configured and unset', () => {
    setAllExcept('HEALTH_ALERT_TWILIO_MIN_SEVERITY')
    expect(getServerTwilioConfig()).toEqual({
      accountSid: 'ACtest1234',
      authToken: 'secret-token',
      from: '+15557654321',
      to: ['+15551234567'],
      minSeverity: 'critical',
    })
  })

  it('splits and trims a comma-separated recipient list', () => {
    setAllExcept('HEALTH_ALERT_TWILIO_MIN_SEVERITY')
    process.env.HEALTH_ALERT_TWILIO_TO = ' +15551234567 , +15559876543 ,'
    expect(getServerTwilioConfig()?.to).toEqual([
      '+15551234567',
      '+15559876543',
    ])
  })

  it('honours HEALTH_ALERT_TWILIO_MIN_SEVERITY=warning', () => {
    setAllExcept('HEALTH_ALERT_TWILIO_MIN_SEVERITY')
    process.env.HEALTH_ALERT_TWILIO_MIN_SEVERITY = 'warning'
    expect(getServerTwilioConfig()?.minSeverity).toBe('warning')
  })

  it('falls back to critical for an unrecognized min-severity value', () => {
    setAllExcept('HEALTH_ALERT_TWILIO_MIN_SEVERITY')
    process.env.HEALTH_ALERT_TWILIO_MIN_SEVERITY = 'bogus'
    expect(getServerTwilioConfig()?.minSeverity).toBe('critical')
  })
})

const PUSHOVER_ENV_KEYS = [
  'HEALTH_ALERT_PUSHOVER_TOKEN',
  'HEALTH_ALERT_PUSHOVER_USER',
] as const

describe('getServerPushoverConfig', () => {
  const original: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of PUSHOVER_ENV_KEYS) {
      original[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of PUSHOVER_ENV_KEYS) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
  })

  it('returns null when neither var is set', () => {
    expect(getServerPushoverConfig()).toBeNull()
  })

  it('returns null when only the token is set', () => {
    process.env.HEALTH_ALERT_PUSHOVER_TOKEN = 'app_tok'
    expect(getServerPushoverConfig()).toBeNull()
  })

  it('returns null when only the user key is set', () => {
    process.env.HEALTH_ALERT_PUSHOVER_USER = 'usr_key'
    expect(getServerPushoverConfig()).toBeNull()
  })

  it('returns null when a var is whitespace-only', () => {
    process.env.HEALTH_ALERT_PUSHOVER_TOKEN = '   '
    process.env.HEALTH_ALERT_PUSHOVER_USER = 'usr_key'
    expect(getServerPushoverConfig()).toBeNull()
  })

  it('trims and returns both values when set', () => {
    process.env.HEALTH_ALERT_PUSHOVER_TOKEN = '  app_tok  '
    process.env.HEALTH_ALERT_PUSHOVER_USER = '  usr_key  '
    expect(getServerPushoverConfig()).toEqual({
      token: 'app_tok',
      user: 'usr_key',
    })
  })
})

describe('getServerHysteresisConfig', () => {
  const HYST_KEYS = [
    'HEALTH_HYSTERESIS_BREACHES',
    'HEALTH_HYSTERESIS_CLEARS',
    'HEALTH_HYSTERESIS_DISK_USAGE_BREACHES',
    'HEALTH_HYSTERESIS_DISK_USAGE_CLEARS',
  ] as const
  let saved: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of HYST_KEYS) {
      saved[key] = process.env[key]
      delete process.env[key]
    }
  })
  afterEach(() => {
    for (const key of HYST_KEYS) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
    saved = {}
  })

  it('falls back to the product default (fire=1, clear=2) when unset', () => {
    const { defaults, byRule } = getServerHysteresisConfig(['disk-usage'])
    expect(defaults).toEqual({
      minConsecutiveBreaches: 1,
      minConsecutiveClears: 2,
    })
    expect(byRule['disk-usage']).toEqual(defaults)
  })

  it('honors global overrides', () => {
    process.env.HEALTH_HYSTERESIS_BREACHES = '3'
    process.env.HEALTH_HYSTERESIS_CLEARS = '4'
    const { defaults } = getServerHysteresisConfig([])
    expect(defaults).toEqual({
      minConsecutiveBreaches: 3,
      minConsecutiveClears: 4,
    })
  })

  it('per-rule override wins over global and default', () => {
    process.env.HEALTH_HYSTERESIS_CLEARS = '5'
    process.env.HEALTH_HYSTERESIS_DISK_USAGE_BREACHES = '2'
    const { byRule } = getServerHysteresisConfig(['disk-usage'])
    expect(byRule['disk-usage']).toEqual({
      minConsecutiveBreaches: 2, // per-rule
      minConsecutiveClears: 5, // inherits global
    })
  })

  it('ignores non-numeric and < 1 values', () => {
    process.env.HEALTH_HYSTERESIS_BREACHES = 'nope'
    process.env.HEALTH_HYSTERESIS_CLEARS = '0'
    const { defaults } = getServerHysteresisConfig([])
    expect(defaults).toEqual({
      minConsecutiveBreaches: 1,
      minConsecutiveClears: 2,
    })
  })
})

// ---------------------------------------------------------------------------
// #4029 — the dispatched PeerDB rule ids get their own per-rule knobs, and a
// parameterised id (`peerdb-mirror-health:<mirror>`) resolves through the
// static base because a colon cannot appear in an env var name.
// ---------------------------------------------------------------------------
describe('perRuleEnvBaseId / resolvePerRuleOverride', () => {
  it('cuts a parameterised id at its first colon', () => {
    expect(perRuleEnvBaseId('peerdb-mirror-health:pg-to-ch')).toBe(
      'peerdb-mirror-health'
    )
    expect(perRuleEnvBaseId('peerdb-log-pattern:ab12cd34')).toBe(
      'peerdb-log-pattern'
    )
    expect(perRuleEnvBaseId('disk-usage')).toBe('disk-usage')
    expect(perRuleEnvBaseId('custom:my-rule')).toBe('custom')
  })

  it('falls back from the exact id to the static base, then to the global', () => {
    const byRule = {
      'disk-usage': 'exact',
      'peerdb-mirror-health': 'base',
    }
    expect(resolvePerRuleOverride(byRule, 'disk-usage', 'global')).toBe('exact')
    expect(
      resolvePerRuleOverride(byRule, 'peerdb-mirror-health:orders', 'global')
    ).toBe('base')
    expect(resolvePerRuleOverride(byRule, 'memory-usage', 'global')).toBe(
      'global'
    )
    // A colon id whose base was never registered keeps the global value —
    // the documented behaviour for `custom:*` rules.
    expect(resolvePerRuleOverride(byRule, 'custom:whatever', 'global')).toBe(
      'global'
    )
  })

  it('keeps a falsy per-rule value (cooldown 0 = no reminders)', () => {
    expect(resolvePerRuleOverride({ 'disk-usage': 0 }, 'disk-usage', 60)).toBe(
      0
    )
  })
})

describe('per-rule settings for the dispatched PeerDB ids', () => {
  const KEYS = [
    'HEALTH_HYSTERESIS_BREACHES',
    'HEALTH_HYSTERESIS_PEERDB_API_HEALTH_BREACHES',
    'HEALTH_HYSTERESIS_PEERDB_MIRROR_HEALTH_BREACHES',
    'HEALTH_ALERT_COOLDOWN_MINUTES',
    'HEALTH_ALERT_COOLDOWN_PEERDB_API_HEALTH_MINUTES',
    'HEALTH_PEERDB_API_CRITICAL_AFTER_MINUTES',
  ] as const
  let saved: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of KEYS) {
      saved[key] = process.env[key]
      delete process.env[key]
    }
  })
  afterEach(() => {
    for (const key of KEYS) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
    saved = {}
  })

  it('resolves the PeerDB ids registered by the sweep', () => {
    process.env.HEALTH_HYSTERESIS_PEERDB_API_HEALTH_BREACHES = '4'
    process.env.HEALTH_HYSTERESIS_PEERDB_MIRROR_HEALTH_BREACHES = '3'
    const { byRule, defaults } = getServerHysteresisConfig(
      PEERDB_ALERT_RULE_IDS
    )
    expect(byRule['peerdb-api-health']?.minConsecutiveBreaches).toBe(4)
    expect(byRule['peerdb-mirror-health']?.minConsecutiveBreaches).toBe(3)
    expect(byRule['peerdb-log-pattern']?.minConsecutiveBreaches).toBe(
      defaults.minConsecutiveBreaches
    )
  })

  it('resolves the PeerDB cooldown override, including 0', () => {
    process.env.HEALTH_ALERT_COOLDOWN_PEERDB_API_HEALTH_MINUTES = '0'
    const { byRule } = getServerAlertCooldownConfig(PEERDB_ALERT_RULE_IDS)
    expect(byRule['peerdb-api-health']).toBe(0)
  })
})

describe('getPeerDBApiCriticalAfterMs', () => {
  const KEY = 'HEALTH_PEERDB_API_CRITICAL_AFTER_MINUTES'
  let saved: string | undefined

  beforeEach(() => {
    saved = process.env[KEY]
    delete process.env[KEY]
  })
  afterEach(() => {
    if (saved === undefined) delete process.env[KEY]
    else process.env[KEY] = saved
  })

  it('defaults to 0 — critical on the first failed sweep, as before #4029', () => {
    expect(getPeerDBApiCriticalAfterMs()).toBe(0)
  })

  it('converts whole minutes to ms and truncates fractions', () => {
    process.env[KEY] = '15'
    expect(getPeerDBApiCriticalAfterMs()).toBe(15 * 60_000)
    process.env[KEY] = '2.9'
    expect(getPeerDBApiCriticalAfterMs()).toBe(2 * 60_000)
  })

  it('treats unset, unparseable and non-positive values as immediate critical', () => {
    for (const raw of ['', '  ', 'nope', '-5', '0']) {
      process.env[KEY] = raw
      expect(getPeerDBApiCriticalAfterMs()).toBe(0)
    }
  })
})

describe('isAnyAlertChannelEnabled', () => {
  const keys = [
    'HEALTH_ALERT_ENABLED',
    'HEALTH_ALERT_WEBHOOK_URL',
    'HEALTH_ALERT_PAGERDUTY_ROUTING_KEY',
    'HEALTH_ALERT_PAGERDUTY_ENABLED',
    'HEALTH_ALERT_NTFY_URL',
  ]
  let saved: Record<string, string | undefined> = {}
  beforeEach(() => {
    saved = {}
    for (const k of keys) {
      saved[k] = process.env[k]
      delete process.env[k]
    }
  })
  afterEach(() => {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k]
      else process.env[k] = saved[k]
    }
  })

  it('is false when nothing is set', () => {
    expect(isAnyAlertChannelEnabled()).toBe(false)
  })

  it('is true when any channel is configured', () => {
    process.env.HEALTH_ALERT_NTFY_URL = 'https://ntfy.sh/t'
    expect(isAnyAlertChannelEnabled()).toBe(true)
  })

  it('ignores a configured channel whose own flag is false', () => {
    process.env.HEALTH_ALERT_PAGERDUTY_ROUTING_KEY = 'R'
    process.env.HEALTH_ALERT_PAGERDUTY_ENABLED = 'off'
    expect(isAnyAlertChannelEnabled()).toBe(false)
  })

  it('explicit false is the master off switch', () => {
    process.env.HEALTH_ALERT_WEBHOOK_URL = 'https://hooks.slack.com/x'
    process.env.HEALTH_ALERT_ENABLED = '0'
    expect(isAnyAlertChannelEnabled()).toBe(false)
  })

  it('explicit true forces it on', () => {
    process.env.HEALTH_ALERT_ENABLED = 'yes'
    expect(isAnyAlertChannelEnabled()).toBe(true)
  })
})

const MATRIX_ENV_KEYS = [
  'HEALTH_ALERT_MATRIX_HOMESERVER_URL',
  'HEALTH_ALERT_MATRIX_ACCESS_TOKEN',
  'HEALTH_ALERT_MATRIX_ROOM_ID',
  'HEALTH_ALERT_MATRIX_ENABLED',
] as const

describe('getServerMatrixConfig', () => {
  const original: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of MATRIX_ENV_KEYS) {
      original[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of MATRIX_ENV_KEYS) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
  })

  const setAll = () => {
    process.env.HEALTH_ALERT_MATRIX_HOMESERVER_URL =
      ' https://matrix.example.org '
    process.env.HEALTH_ALERT_MATRIX_ACCESS_TOKEN = 'syt_tok'
    process.env.HEALTH_ALERT_MATRIX_ROOM_ID = '!abc:example.org'
  }

  it('returns the trimmed config when all three are set', () => {
    setAll()
    expect(getServerMatrixConfig()).toEqual({
      homeserverUrl: 'https://matrix.example.org',
      accessToken: 'syt_tok',
      roomId: '!abc:example.org',
    })
  })

  it('returns null when any field is missing, the URL is not http(s), or the room is an alias', () => {
    expect(getServerMatrixConfig()).toBeNull()
    setAll()
    delete process.env.HEALTH_ALERT_MATRIX_ACCESS_TOKEN
    expect(getServerMatrixConfig()).toBeNull()
    setAll()
    process.env.HEALTH_ALERT_MATRIX_HOMESERVER_URL = 'ftp://matrix.example.org'
    expect(getServerMatrixConfig()).toBeNull()
    setAll()
    process.env.HEALTH_ALERT_MATRIX_ROOM_ID = '#ops:example.org'
    expect(getServerMatrixConfig()).toBeNull()
  })

  it('normalizes the env homeserver, allowing http for LAN homeservers', () => {
    process.env.HEALTH_ALERT_MATRIX_HOMESERVER_URL = 'http://10.0.0.5:8008/'
    process.env.HEALTH_ALERT_MATRIX_ACCESS_TOKEN = 'syt_tok'
    process.env.HEALTH_ALERT_MATRIX_ROOM_ID = '!abc:example.org'
    expect(getServerMatrixConfig()?.homeserverUrl).toBe('http://10.0.0.5:8008')
  })

  it('treats invalid env config as unconfigured and never logs the token', () => {
    __resetMatrixConfigWarningsForTests()
    const warnings: string[] = []
    const spy = spyOn(console, 'warn').mockImplementation((...a: unknown[]) => {
      warnings.push(a.map(String).join(' '))
    })
    try {
      process.env.HEALTH_ALERT_MATRIX_ACCESS_TOKEN = 'syt_SECRET_value'
      process.env.HEALTH_ALERT_MATRIX_ROOM_ID = '!abc:example.org'
      for (const bad of [
        'https://user:pw@matrix.example.org',
        'https://matrix.example.org?x=1',
        'https://matrix.example.org#f',
      ]) {
        process.env.HEALTH_ALERT_MATRIX_HOMESERVER_URL = bad
        expect(getServerMatrixConfig()).toBeNull()
      }
      process.env.HEALTH_ALERT_MATRIX_HOMESERVER_URL =
        'https://matrix.example.org'
      process.env.HEALTH_ALERT_MATRIX_ROOM_ID = '!a b:example.org'
      expect(getServerMatrixConfig()).toBeNull()
      expect(warnings.length).toBeGreaterThan(0)
      expect(warnings.join('\n')).not.toContain('syt_SECRET_value')
    } finally {
      spy.mockRestore()
    }
  })

  it('turns alerting on, unless HEALTH_ALERT_MATRIX_ENABLED is false', () => {
    const saved = process.env.HEALTH_ALERT_ENABLED
    delete process.env.HEALTH_ALERT_ENABLED
    try {
      setAll()
      expect(isAnyAlertChannelEnabled()).toBe(true)
      process.env.HEALTH_ALERT_MATRIX_ENABLED = 'false'
      expect(isAnyAlertChannelEnabled()).toBe(false)
    } finally {
      if (saved === undefined) delete process.env.HEALTH_ALERT_ENABLED
      else process.env.HEALTH_ALERT_ENABLED = saved
    }
  })
})

describe('parseAlertIdentity (deployment identity on alerts)', () => {
  it('returns {} when nothing is set, so alert bodies stay unchanged', () => {
    expect(parseAlertIdentity({})).toEqual({})
  })

  it('reads instance, dashboard base URL (trailing slash stripped), metadata', () => {
    expect(
      parseAlertIdentity({
        HEALTH_ALERT_INSTANCE_NAME: ' prod-eu ',
        HEALTH_ALERT_DASHBOARD_URL: 'https://chm.example.com/',
        HEALTH_ALERT_METADATA: 'team=db, region=eu',
      })
    ).toEqual({
      instanceName: 'prod-eu',
      dashboardBaseUrl: 'https://chm.example.com',
      metadata: { team: 'db', region: 'eu' },
    })
  })

  it('returns the normalized href so markup characters arrive encoded', () => {
    const base = (url: string) =>
      parseAlertIdentity({ HEALTH_ALERT_DASHBOARD_URL: url }).dashboardBaseUrl
    expect(base('https://x/a"b')).toBe('https://x/a%22b')
    expect(base('https://x/a<b> c')).toBe('https://x/a%3Cb%3E%20c')
    expect(base('https://x/a)b')).toBe('https://x/a)b')
  })

  it('ignores a non-http(s) or malformed dashboard URL', () => {
    for (const url of ['javascript:alert(1)', 'ftp://x', 'not a url']) {
      expect(
        parseAlertIdentity({ HEALTH_ALERT_DASHBOARD_URL: url }).dashboardBaseUrl
      ).toBeUndefined()
    }
  })
})

describe('parseAlertMetadata', () => {
  it('accepts a JSON object and drops non-string values', () => {
    expect(parseAlertMetadata('{"team":"db","n":1}')).toEqual({ team: 'db' })
  })

  it('drops invalid keys, long values, and CR/LF values', () => {
    expect(
      parseAlertMetadata(
        JSON.stringify({
          'bad key': 'x',
          ok: 'y',
          long: 'z'.repeat(129),
          nl: 'a\nb',
          [`k${'x'.repeat(32)}`]: 'v',
        })
      )
    ).toEqual({ ok: 'y' })
    expect(parseAlertMetadata('novalue,=x,a=1')).toEqual({ a: '1' })
  })

  it('keeps at most 10 pairs; garbage input yields undefined', () => {
    const many = Array.from({ length: 12 }, (_, i) => `k${i}=v`).join(',')
    expect(Object.keys(parseAlertMetadata(many) ?? {})).toHaveLength(10)
    expect(parseAlertMetadata('{not json')).toBeUndefined()
    expect(parseAlertMetadata('[1,2]')).toBeUndefined()
    expect(parseAlertMetadata('')).toBeUndefined()
  })
})

describe('getServerAlertCooldownConfig (#3869)', () => {
  const KEYS = [
    'HEALTH_ALERT_COOLDOWN_MINUTES',
    'HEALTH_ALERT_COOLDOWN_DISK_USAGE_MINUTES',
    'HEALTH_ALERT_COOLDOWN_CRITICAL_MINUTES',
    'HEALTH_ALERT_COOLDOWN_WARNING_MINUTES',
  ] as const
  let saved: Record<string, string | undefined> = {}
  const MIN = 60_000

  beforeEach(() => {
    for (const key of KEYS) {
      saved[key] = process.env[key]
      delete process.env[key]
    }
  })
  afterEach(() => {
    for (const key of KEYS) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
    saved = {}
  })

  it('defaults to 60 minutes globally and per rule', () => {
    const { defaultMs, byRule, bySeverity } = getServerAlertCooldownConfig([
      'disk-usage',
    ])
    expect(defaultMs).toBe(60 * MIN)
    // byRule / bySeverity carry explicit overrides only.
    expect(byRule).toEqual({})
    expect(bySeverity).toEqual({})
  })

  it('a per-rule override wins over the global value, with id mangling', () => {
    process.env.HEALTH_ALERT_COOLDOWN_MINUTES = '30'
    process.env.HEALTH_ALERT_COOLDOWN_DISK_USAGE_MINUTES = '240'
    const { defaultMs, byRule } = getServerAlertCooldownConfig([
      'disk-usage',
      'cpu',
    ])
    expect(defaultMs).toBe(30 * MIN)
    expect(byRule['disk-usage']).toBe(240 * MIN)
    expect(byRule.cpu).toBeUndefined()
  })

  it('a per-rule 0 is honoured (alert once until resolved or escalated)', () => {
    process.env.HEALTH_ALERT_COOLDOWN_DISK_USAGE_MINUTES = '0'
    const { byRule } = getServerAlertCooldownConfig(['disk-usage'])
    expect(byRule['disk-usage']).toBe(0)
  })

  it.each([
    '-5',
    'abc',
    '',
    '  ',
  ])('an invalid per-rule value %p falls back to the global value', (value) => {
    process.env.HEALTH_ALERT_COOLDOWN_MINUTES = '15'
    process.env.HEALTH_ALERT_COOLDOWN_DISK_USAGE_MINUTES = value
    const { byRule, defaultMs } = getServerAlertCooldownConfig(['disk-usage'])
    expect(byRule['disk-usage']).toBeUndefined()
    expect(defaultMs).toBe(15 * MIN)
  })

  it('reads per-severity cooldowns in ms, 0 included', () => {
    process.env.HEALTH_ALERT_COOLDOWN_CRITICAL_MINUTES = '10'
    process.env.HEALTH_ALERT_COOLDOWN_WARNING_MINUTES = '0'
    const { bySeverity } = getServerAlertCooldownConfig([])
    expect(bySeverity).toEqual({ critical: 10 * MIN, warning: 0 })
  })

  it.each([
    '-5',
    'abc',
    '',
    '  ',
  ])('an invalid per-severity value %p is treated as unset', (value) => {
    process.env.HEALTH_ALERT_COOLDOWN_CRITICAL_MINUTES = value
    process.env.HEALTH_ALERT_COOLDOWN_WARNING_MINUTES = value
    const { bySeverity } = getServerAlertCooldownConfig([])
    expect(bySeverity).toEqual({})
  })

  it('a per-severity value does not change the global default', () => {
    process.env.HEALTH_ALERT_COOLDOWN_MINUTES = '30'
    process.env.HEALTH_ALERT_COOLDOWN_CRITICAL_MINUTES = '5'
    expect(getServerAlertCooldownConfig([]).defaultMs).toBe(30 * MIN)
  })

  it('keeps a per-rule value next to a per-severity one', () => {
    process.env.HEALTH_ALERT_COOLDOWN_CRITICAL_MINUTES = '5'
    process.env.HEALTH_ALERT_COOLDOWN_DISK_USAGE_MINUTES = '0'
    const { byRule, bySeverity } = getServerAlertCooldownConfig(['disk-usage'])
    expect(byRule['disk-usage']).toBe(0)
    expect(bySeverity.critical).toBe(5 * MIN)
  })
})

describe('getServerRepeatMinDeltaConfig (#4049)', () => {
  const KEYS = [
    'HEALTH_ALERT_REPEAT_MIN_DELTA',
    'HEALTH_ALERT_REPEAT_MIN_DELTA_DISK_USAGE',
    'HEALTH_ALERT_REPEAT_MIN_DELTA_PEERDB_API_HEALTH',
  ] as const
  let saved: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of KEYS) {
      saved[key] = process.env[key]
      delete process.env[key]
    }
  })
  afterEach(() => {
    for (const key of KEYS) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
    saved = {}
  })

  it('is off (null) when unset', () => {
    const { default: d, byRule } = getServerRepeatMinDeltaConfig(['disk-usage'])
    expect(d).toBeNull()
    expect(byRule['disk-usage']).toBeNull()
  })

  it('a per-rule override wins over the global value, with id mangling', () => {
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA = '2.5'
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA_DISK_USAGE = '10'
    const { default: d, byRule } = getServerRepeatMinDeltaConfig([
      'disk-usage',
      'cpu',
    ])
    expect(d).toBe(2.5)
    expect(byRule['disk-usage']).toBe(10)
    expect(byRule.cpu).toBe(2.5)
  })

  it('a per-rule 0 is honoured', () => {
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA = '5'
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA_DISK_USAGE = '0'
    const { byRule } = getServerRepeatMinDeltaConfig(['disk-usage'])
    expect(byRule['disk-usage']).toBe(0)
  })

  it.each([
    '-1',
    'abc',
    '',
    '  ',
    'Infinity',
  ])('an invalid value %p is treated as unset', (value) => {
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA = value
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA_DISK_USAGE = '4'
    const { default: d, byRule } = getServerRepeatMinDeltaConfig([
      'disk-usage',
      'cpu',
    ])
    expect(d).toBeNull()
    expect(byRule.cpu).toBeNull()
    expect(byRule['disk-usage']).toBe(4)
  })

  it('resolves the PeerDB override by static base id', () => {
    process.env.HEALTH_ALERT_REPEAT_MIN_DELTA_PEERDB_API_HEALTH = '3'
    const { byRule } = getServerRepeatMinDeltaConfig(PEERDB_ALERT_RULE_IDS)
    expect(byRule['peerdb-api-health']).toBe(3)
  })
})

describe('getServerRepeatBackoffMaxMs (#4049)', () => {
  let saved: string | undefined
  beforeEach(() => {
    saved = process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES
    delete process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES
  })
  afterEach(() => {
    if (saved === undefined) delete process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES
    else process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES = saved
  })

  it('is on by default: 24 h when unset', () => {
    expect(getServerRepeatBackoffMaxMs()).toBe(1440 * 60_000)
  })

  it('an explicit 0 turns it off', () => {
    process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES = '0'
    expect(getServerRepeatBackoffMaxMs()).toBeNull()
  })

  it('converts a positive number of minutes to ms', () => {
    process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES = '240'
    expect(getServerRepeatBackoffMaxMs()).toBe(240 * 60_000)
    process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES = '1.5'
    expect(getServerRepeatBackoffMaxMs()).toBe(90_000)
  })

  it.each([
    '-5',
    'abc',
    '',
    '  ',
    'Infinity',
  ])('an invalid value %p keeps the default', (value) => {
    process.env.HEALTH_ALERT_BACKOFF_MAX_MINUTES = value
    expect(getServerRepeatBackoffMaxMs()).toBe(1440 * 60_000)
  })
})

describe('getServerMaxPerDestination (#4444)', () => {
  let saved: string | undefined
  beforeEach(() => {
    saved = process.env.HEALTH_ALERT_MAX_PER_DESTINATION
    delete process.env.HEALTH_ALERT_MAX_PER_DESTINATION
  })
  afterEach(() => {
    if (saved === undefined) delete process.env.HEALTH_ALERT_MAX_PER_DESTINATION
    else process.env.HEALTH_ALERT_MAX_PER_DESTINATION = saved
  })

  it('defaults to 10', () => {
    expect(getServerMaxPerDestination()).toBe(10)
  })

  it('reads a whole number and 0 turns the cap off', () => {
    process.env.HEALTH_ALERT_MAX_PER_DESTINATION = '25'
    expect(getServerMaxPerDestination()).toBe(25)
    process.env.HEALTH_ALERT_MAX_PER_DESTINATION = '0'
    expect(getServerMaxPerDestination()).toBe(0)
  })

  it.each([
    '-1',
    '2.5',
    'abc',
    '',
    ' ',
  ])('invalid %p keeps the default', (v) => {
    process.env.HEALTH_ALERT_MAX_PER_DESTINATION = v
    expect(getServerMaxPerDestination()).toBe(10)
  })
})

describe('getServerMutedRules (#3869)', () => {
  let saved: string | undefined
  beforeEach(() => {
    saved = process.env.HEALTH_ALERT_MUTED_RULES
    delete process.env.HEALTH_ALERT_MUTED_RULES
  })
  afterEach(() => {
    if (saved === undefined) delete process.env.HEALTH_ALERT_MUTED_RULES
    else process.env.HEALTH_ALERT_MUTED_RULES = saved
  })

  it('is empty when unset', () => {
    expect(getServerMutedRules()).toEqual([])
  })

  it('splits on commas, trims, and drops empty entries', () => {
    process.env.HEALTH_ALERT_MUTED_RULES = ' disk-usage, ,replication-* ,'
    expect(getServerMutedRules()).toEqual(['disk-usage', 'replication-*'])
  })
})

describe('getServerSlackCooldownMs', () => {
  let saved: string | undefined
  beforeEach(() => {
    saved = process.env.HEALTH_ALERT_SLACK_COOLDOWN_MINUTES
    delete process.env.HEALTH_ALERT_SLACK_COOLDOWN_MINUTES
  })
  afterEach(() => {
    if (saved === undefined) {
      delete process.env.HEALTH_ALERT_SLACK_COOLDOWN_MINUTES
    } else process.env.HEALTH_ALERT_SLACK_COOLDOWN_MINUTES = saved
  })

  it('defaults to 10 minutes', () => {
    expect(DEFAULT_SLACK_COOLDOWN_MS).toBe(10 * 60_000)
    expect(getServerSlackCooldownMs()).toBe(DEFAULT_SLACK_COOLDOWN_MS)
  })

  it('reads minutes, and 0 turns it off', () => {
    process.env.HEALTH_ALERT_SLACK_COOLDOWN_MINUTES = '30'
    expect(getServerSlackCooldownMs()).toBe(30 * 60_000)
    process.env.HEALTH_ALERT_SLACK_COOLDOWN_MINUTES = '0'
    expect(getServerSlackCooldownMs()).toBe(0)
  })

  it.each([
    'abc',
    '-5',
    '',
    ' ',
    'NaN',
  ])('invalid %p keeps the default', (v) => {
    process.env.HEALTH_ALERT_SLACK_COOLDOWN_MINUTES = v
    expect(getServerSlackCooldownMs()).toBe(DEFAULT_SLACK_COOLDOWN_MS)
  })
})

describe('getServerSlackSummaryRules', () => {
  let saved: string | undefined
  beforeEach(() => {
    saved = process.env.HEALTH_ALERT_SLACK_SUMMARY_RULES
    delete process.env.HEALTH_ALERT_SLACK_SUMMARY_RULES
  })
  afterEach(() => {
    if (saved === undefined) delete process.env.HEALTH_ALERT_SLACK_SUMMARY_RULES
    else process.env.HEALTH_ALERT_SLACK_SUMMARY_RULES = saved
  })

  it('is empty by default', () => {
    expect(getServerSlackSummaryRules()).toEqual([])
  })

  it('splits on commas and keeps globs', () => {
    process.env.HEALTH_ALERT_SLACK_SUMMARY_RULES = ' query-failure-*, ,silent '
    expect(getServerSlackSummaryRules()).toEqual(['query-failure-*', 'silent'])
  })
})
