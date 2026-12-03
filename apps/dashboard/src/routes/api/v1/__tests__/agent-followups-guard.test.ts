/**
 * Follow-ups route guards: durable rate limits and fixed model on Cloud.
 */

import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

const realCloudMode = { ...(await import('@/lib/cloud/cloud-mode')) }
const realRateLimiter = { ...(await import('@/lib/api/rate-limiter')) }
const realServerEnv = { ...(await import('@/lib/api/server-env')) }
const realAgentApiAuth = { ...(await import('@/lib/auth/agent-api-auth')) }
const realAgentRuntime = { ...(await import('@/routes/api/v1/-agent/runtime')) }
const realProviderChatModel = {
  ...(await import('@/lib/ai/agent/provider-chat-model')),
}

mock.module('cloudflare:workers', () => ({ env: {} }))

let cloudMode = true
mock.module('@/lib/cloud/cloud-mode', () => ({
  isCloudModeServer: () => cloudMode,
  isCloudModeClient: () => cloudMode,
  parseCloudMode: (value: string | null | undefined) =>
    value === 'true' || value === '1' || value === 'cloud',
}))

let allowed = true
const checkRateLimitDurable = mock(
  async (_key?: string, _limit?: number, _binding?: string) => ({
    allowed,
    retryAfterSec: 7,
    remaining: 0,
  })
)
mock.module('@/lib/api/rate-limiter', () => ({
  checkRateLimitDurable,
  clientIpKey: () => '203.0.113.9',
  getAgentRateLimitPerMin: () => 10,
  RATE_LIMIT_BINDING_AGENT: 'AGENT_RL',
  rateLimitResponse: (retryAfterSec: number) =>
    new Response(JSON.stringify({ error: 'rate limited', retryAfterSec }), {
      status: 429,
    }),
}))
mock.module('@/lib/api/server-env', () => ({ bridgeClickHouseEnv: () => {} }))
mock.module('@/lib/auth/agent-api-auth', () => ({
  authorizeAgentApiRequest: async () => null,
}))

let userId = 'guest'
mock.module('@/routes/api/v1/-agent/runtime', () => ({
  resolveAgentUserId: async () => userId,
}))

// An invalid model object makes generation fail inside the route's try block.
const resolveAgentChatModel = mock((_input: { model: string }) => ({
  model: {} as never,
  providerId: 'test',
}))
mock.module('@/lib/ai/agent/provider-chat-model', () => ({
  DEFAULT_MODEL: 'default/model',
  resolveAgentChatModel,
}))
const actualProviders = await import('@/lib/ai/providers')
mock.module('@/lib/ai/providers', () => ({
  ...actualProviders,
  isProviderConfigured: () => true,
}))

// Restore the real modules so these mocks never leak into other test files.
afterAll(() => {
  mock.module('cloudflare:workers', () => ({ env: {} }))
  mock.module('@/lib/cloud/cloud-mode', () => ({ ...realCloudMode }))
  mock.module('@/lib/api/rate-limiter', () => ({ ...realRateLimiter }))
  mock.module('@/lib/api/server-env', () => ({ ...realServerEnv }))
  mock.module('@/lib/auth/agent-api-auth', () => ({ ...realAgentApiAuth }))
  mock.module('@/routes/api/v1/-agent/runtime', () => ({
    ...realAgentRuntime,
  }))
  mock.module('@/lib/ai/agent/provider-chat-model', () => ({
    ...realProviderChatModel,
  }))
  mock.module('@/lib/ai/providers', () => ({ ...actualProviders }))
})

const { Route } = await import('@/routes/api/v1/agent/followups')
const { GUEST_DEFAULT_AGENT_MODEL } = await import('@/lib/billing/guest-ai')

function post(model: string): Promise<Response> {
  const handler = (
    Route.options as unknown as {
      server: {
        handlers: {
          POST: (ctx: { request: Request }) => Promise<Response>
        }
      }
    }
  ).server.handlers.POST
  return handler({
    request: new Request('http://localhost/api/v1/agent/followups', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', parts: [{ type: 'text', text: 'hello' }] }],
      }),
    }),
  })
}

describe('POST /api/v1/agent/followups guards', () => {
  beforeEach(() => {
    cloudMode = true
    userId = 'guest'
    allowed = true
    checkRateLimitDurable.mockClear()
    resolveAgentChatModel.mockClear()
  })

  test('cloud guest ignores the requested model', async () => {
    await post('anyrouter:openai/gpt-x')
    expect(resolveAgentChatModel.mock.calls[0]?.[0].model).toBe(
      GUEST_DEFAULT_AGENT_MODEL
    )
  })

  test('cloud signed-in caller ignores the requested model', async () => {
    userId = 'user_1'
    await post('anyrouter:openai/gpt-x')
    expect(resolveAgentChatModel.mock.calls[0]?.[0].model).toBe(
      GUEST_DEFAULT_AGENT_MODEL
    )
  })

  test('self-hosted keeps the requested model', async () => {
    cloudMode = false
    await post('anyrouter:openai/gpt-x')
    expect(resolveAgentChatModel.mock.calls[0]?.[0].model).toBe(
      'anyrouter:openai/gpt-x'
    )
  })

  test('rate-limited request returns 429 before any model work', async () => {
    allowed = false
    const res = await post('anyrouter:openai/gpt-x')
    expect(res.status).toBe(429)
    expect(resolveAgentChatModel).not.toHaveBeenCalled()
  })

  test('cloud guest is limited by IP then guest identity', async () => {
    await post('x:y')
    const keys = checkRateLimitDurable.mock.calls.map((c) => c[0])
    expect(keys[0]).toBe('followups:ip:203.0.113.9')
    expect(keys[1]).toMatch(/^followups:guest:/)
    expect(checkRateLimitDurable.mock.calls[1]?.[1]).toBe(5)
  })

  test('signed-in caller is limited per user', async () => {
    userId = 'user_1'
    await post('x:y')
    expect(checkRateLimitDurable.mock.calls[1]?.[0]).toBe(
      'followups:user:user_1'
    )
  })
})
