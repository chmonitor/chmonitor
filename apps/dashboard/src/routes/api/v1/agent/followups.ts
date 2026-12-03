/**
 * Agent follow-up suggestion endpoint.
 *
 * POST /api/v1/agent/followups
 *
 * Generates short, context-aware questions after the main assistant response.
 * This route is intentionally separate from the streaming answer path so
 * failures never hide a completed answer.
 *
 * - bridgeClickHouseEnv(env) invoked first (parity with other routes;
 *   keeps env shape consistent if any downstream model resolution reads it).
 */

import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'

import { resolveAgentUserId } from '../-agent/runtime'
import { env } from 'cloudflare:workers'
import { generateText, type LanguageModel, Output } from 'ai'
import { classifyError } from '@/lib/ai/agent/errors'
import {
  DEFAULT_MODEL,
  resolveAgentChatModel,
} from '@/lib/ai/agent/provider-chat-model'
import { DEFAULT_AGENT_MODEL } from '@/lib/ai/agent-model-registry'
import {
  isAnyRouterAutoModelId,
  resolveAnyRouterAutoModelId,
} from '@/lib/ai/anyrouter-dynamic-models'
import {
  isProviderConfigured,
  parseModelId,
  providerNotConfiguredMessage,
} from '@/lib/ai/providers'
import {
  checkRateLimitDurable,
  clientIpKey,
  getAgentRateLimitPerMin,
  RATE_LIMIT_BINDING_AGENT,
  rateLimitResponse,
} from '@/lib/api/rate-limiter'
import { bridgeClickHouseEnv } from '@/lib/api/server-env'
import { authorizeAgentApiRequest } from '@/lib/auth/agent-api-auth'
import {
  GUEST_DEFAULT_AGENT_MODEL,
  getGuestAiRateLimitPerMin,
  guestOwnerIdFromIp,
} from '@/lib/billing/guest-ai'
import { isCloudModeServer } from '@/lib/cloud/cloud-mode'

const MAX_MESSAGES = 12
const MAX_TEXT_CHARS = 1_200
const MAX_PROMPT_CHARS = 9_000
const MAX_REQUEST_BODY_BYTES = 64 * 1024

const FollowupsOutputSchema = z.object({
  suggestions: z
    .array(
      z
        .string()
        .trim()
        .min(8)
        .max(120)
        .describe('A short ClickHouse monitoring follow-up question.')
    )
    .min(2)
    .max(3),
})

type FollowupsRequestBody = {
  readonly messages?: unknown
  readonly model?: string
}

type FollowupsMessage = {
  readonly role: string
  readonly parts: readonly unknown[]
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function clampText(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value
  return `${value.slice(0, maxChars - 3)}...`
}

function getTextFromPart(part: unknown): string | null {
  if (!isObject(part) || typeof part.type !== 'string') return null
  if (part.type === 'text' && typeof part.text === 'string') {
    return part.text
  }
  if (part.type === 'reasoning' && typeof part.text === 'string') {
    return `Reasoning: ${part.text}`
  }
  if (part.type === 'data-usage') {
    return null
  }
  if (part.type === 'dynamic-tool') {
    const toolName = typeof part.toolName === 'string' ? part.toolName : 'tool'
    return `Tool call: ${toolName}`
  }
  if (part.type.startsWith('tool-')) {
    return `Tool call: ${part.type.replace(/^tool-/, '')}`
  }
  return null
}

async function readRequestBodyTextWithLimit(
  request: Request,
  maxBytes: number
): Promise<string | null> {
  const bodyStream = request.body
  if (!bodyStream) return ''

  const reader = bodyStream.getReader()
  const decoder = new TextDecoder()
  const chunks: string[] = []
  let byteLength = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      byteLength += value.length
      if (byteLength > maxBytes) {
        try {
          await reader.cancel()
        } catch (_error) {
          // Ignore cancellation errors if the stream is already closed.
        }
        return null
      }

      chunks.push(decoder.decode(value, { stream: true }))
    }
  } finally {
    reader.releaseLock()
  }

  chunks.push(decoder.decode())
  return chunks.join('')
}

async function readJsonBody(
  request: Request
): Promise<
  | { ok: true; value: unknown }
  | { ok: false; status: number; code: string; message: string }
> {
  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_REQUEST_BODY_BYTES
  ) {
    return {
      ok: false,
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Follow-up request body is too large.',
    }
  }

  let text: string
  try {
    const bodyText = await readRequestBodyTextWithLimit(
      request,
      MAX_REQUEST_BODY_BYTES
    )
    if (bodyText === null) {
      return {
        ok: false,
        status: 413,
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Follow-up request body is too large.',
      }
    }
    text = bodyText
  } catch (_error) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_BODY',
      message: 'Invalid request body',
    }
  }

  try {
    return { ok: true, value: text.trim() ? JSON.parse(text) : {} }
  } catch (_error) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Invalid JSON payload',
    }
  }
}

function normalizeMessages(
  value: unknown
):
  | { ok: true; messages: FollowupsMessage[] }
  | { ok: false; code: string; message: string } {
  if (value === undefined) return { ok: true, messages: [] }
  if (!Array.isArray(value)) {
    return {
      ok: false,
      code: 'INVALID_MESSAGES',
      message: 'messages must be an array.',
    }
  }

  const messages: FollowupsMessage[] = []
  for (const [index, message] of value.entries()) {
    if (
      !isObject(message) ||
      typeof message.role !== 'string' ||
      !Array.isArray(message.parts)
    ) {
      return {
        ok: false,
        code: 'INVALID_MESSAGE',
        message: `messages[${index}] must include role and parts array.`,
      }
    }

    messages.push({
      role: message.role,
      parts: message.parts,
    })
  }

  return { ok: true, messages }
}

function buildConversationContext(
  messages: readonly FollowupsMessage[]
): string {
  const lines = messages
    .slice(-MAX_MESSAGES)
    .map((message) => {
      const text = message.parts
        .map(getTextFromPart)
        .filter((part): part is string => Boolean(part))
        .join('\n')
        .trim()

      if (!text) return null

      return `${message.role}: ${clampText(text, MAX_TEXT_CHARS)}`
    })
    .filter((line): line is string => Boolean(line))

  return clampText(lines.join('\n\n'), MAX_PROMPT_CHARS)
}

function normalizeSuggestions(values: readonly string[]): string[] {
  const seen = new Set<string>()
  const suggestions: string[] = []

  for (const value of values) {
    const text = value.replace(/\s+/g, ' ').trim()
    const key = text.toLowerCase()
    if (!text || seen.has(key)) continue

    seen.add(key)
    suggestions.push(text)
    if (suggestions.length === 3) break
  }

  return suggestions
}

/** Free OpenRouter model (resolved to the configured free fallback). */
const FOLLOWUPS_CHEAP_MODEL = 'openrouter:openrouter/free'
export const FOLLOWUPS_MAX_OUTPUT_TOKENS = 200

/**
 * Try each model in order and return the first valid set of suggestions.
 * Throws the last error when every model fails.
 */
export async function generateFollowupSuggestions({
  context,
  models,
}: {
  context: string
  models: LanguageModel[]
}): Promise<string[]> {
  let lastError: unknown
  for (const model of models) {
    try {
      const result = await generateText({
        model,
        maxOutputTokens: FOLLOWUPS_MAX_OUTPUT_TOKENS,
        system:
          'Generate concise ClickHouse monitoring follow-up questions. Return only useful next questions a database operator would click. Do not include markdown, numbering, or explanations.',
        prompt: `Conversation context:\n${context}\n\nReturn 2 or 3 short follow-up questions that naturally continue this investigation.`,
        output: Output.object({
          schema: FollowupsOutputSchema,
        }),
      })
      const suggestions = normalizeSuggestions(result.output.suggestions)
      if (suggestions.length < 2) {
        throw new Error('Follow-up generation returned too few suggestions.')
      }
      return suggestions
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

async function handlePost(request: Request): Promise<Response> {
  bridgeClickHouseEnv(env as Record<string, string | undefined>)

  // Same budgets as POST /api/v1/agent, under separate keys so follow-ups do
  // not consume the chat bucket. IP first, then per identity after auth.
  const ip = clientIpKey(request, env as Record<string, string | undefined>)
  const ipLimit = await checkRateLimitDurable(
    `followups:ip:${ip}`,
    getAgentRateLimitPerMin(),
    RATE_LIMIT_BINDING_AGENT
  )
  if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfterSec)

  const authResponse = await authorizeAgentApiRequest(request)
  if (authResponse) return authResponse

  const userId = await resolveAgentUserId()
  const cloud = isCloudModeServer()
  if (userId === 'guest') {
    if (cloud) {
      const guestOwnerId = await guestOwnerIdFromIp(ip)
      const identityLimit = await checkRateLimitDurable(
        `followups:guest:${guestOwnerId}`,
        getGuestAiRateLimitPerMin(),
        RATE_LIMIT_BINDING_AGENT
      )
      if (!identityLimit.allowed) {
        return rateLimitResponse(identityLimit.retryAfterSec)
      }
    }
  } else {
    const identityLimit = await checkRateLimitDurable(
      `followups:user:${userId}`,
      getAgentRateLimitPerMin(),
      RATE_LIMIT_BINDING_AGENT
    )
    if (!identityLimit.allowed) {
      return rateLimitResponse(identityLimit.retryAfterSec)
    }
  }

  const parsedBody = await readJsonBody(request)
  if (!parsedBody.ok) {
    return Response.json(
      {
        error: {
          message: parsedBody.message,
          code: parsedBody.code,
        },
      },
      { status: parsedBody.status }
    )
  }

  const body = isObject(parsedBody.value)
    ? (parsedBody.value as FollowupsRequestBody)
    : {}

  const normalizedMessages = normalizeMessages(body.messages)
  if (!normalizedMessages.ok) {
    return Response.json(
      {
        error: {
          message: normalizedMessages.message,
          code: normalizedMessages.code,
        },
      },
      { status: 400 }
    )
  }

  // Cloud runs on the deployment key: the caller never picks the model, only
  // the fixed free one is used. Self-hosted keeps the operator's own choice.
  let model = cloud
    ? GUEST_DEFAULT_AGENT_MODEL
    : typeof body.model === 'string' && body.model.trim().length > 0
      ? body.model.trim()
      : DEFAULT_MODEL
  if (!cloud && isAnyRouterAutoModelId(model)) {
    const top = await resolveAnyRouterAutoModelId()
    model = top ?? DEFAULT_AGENT_MODEL
  }
  const { provider: requestedProvider } = parseModelId(model)

  if (!isProviderConfigured(requestedProvider)) {
    const classified = classifyError(
      {
        statusCode: 503,
        error: {
          code: 'provider_not_configured',
          message: providerNotConfiguredMessage(requestedProvider),
        },
      },
      { model, provider: requestedProvider }
    )

    return Response.json({ error: classified }, { status: 503 })
  }

  const context = buildConversationContext(normalizedMessages.messages)

  if (!context) {
    return Response.json({ suggestions: [] })
  }

  const { model: modelInstance, providerId } = resolveAgentChatModel({
    model,
    hasTools: false,
    referer: request.headers.get('origin') ?? undefined,
  })
  // Follow-ups are cheap filler: try the free model first when OpenRouter is
  // configured, and fall back to the requested model if it fails.
  const cheapModel = isProviderConfigured('openrouter')
    ? resolveAgentChatModel({
        model: FOLLOWUPS_CHEAP_MODEL,
        hasTools: false,
        referer: request.headers.get('origin') ?? undefined,
      }).model
    : null

  try {
    const suggestions = await generateFollowupSuggestions({
      context,
      models: cheapModel ? [cheapModel, modelInstance] : [modelInstance],
    })

    return Response.json({ suggestions })
  } catch (error) {
    const classified = classifyError(error, { model, provider: providerId })
    console.error('[Agent Followups API] Classified error:', classified)
    return Response.json(
      {
        error: classified,
      },
      { status: classified.statusCode ?? 502 }
    )
  }
}

export const Route = createFileRoute('/api/v1/agent/followups')({
  server: {
    handlers: {
      POST: async ({ request }) => handlePost(request),
    },
  },
})
