/**
 * Covers `validateEvent` itself, the only signature gate for every Polar
 * billing webhook. Payloads are signed with the same `standardwebhooks`
 * library the implementation verifies with, so this exercises real
 * verification instead of re-implementing the scheme.
 */

import { validateEvent, WebhookVerificationError } from './polar-webhooks'
import { describe, expect, test } from 'bun:test'
import { Webhook } from 'standardwebhooks'

const SECRET = 'test-polar-secret'
const base64Secret = Buffer.from(SECRET, 'utf-8').toString('base64')
const body = JSON.stringify({
  type: 'subscription.created',
  data: { id: 'sub_1' },
})

function signedHeaders(payload: string, id = 'msg_1') {
  const timestamp = new Date()
  return {
    'webhook-id': id,
    'webhook-timestamp': String(Math.floor(timestamp.getTime() / 1000)),
    'webhook-signature': new Webhook(base64Secret).sign(id, timestamp, payload),
  }
}

describe('validateEvent', () => {
  test('accepts a correctly signed payload and returns the parsed event', () => {
    const event = validateEvent(body, signedHeaders(body), SECRET)

    expect(event.type).toBe('subscription.created')
    expect(event.data).toEqual({ id: 'sub_1' })
  })

  test('rejects a payload signed with a different secret', () => {
    expect(() =>
      validateEvent(body, signedHeaders(body), 'other-secret')
    ).toThrow(WebhookVerificationError)
  })

  test('rejects a tampered body', () => {
    expect(() =>
      validateEvent(`${body} `, signedHeaders(body), SECRET)
    ).toThrow(WebhookVerificationError)
  })

  test('accepts headers whose keys are not lowercase', () => {
    const {
      'webhook-id': id,
      'webhook-timestamp': timestamp,
      'webhook-signature': signature,
    } = signedHeaders(body)

    const event = validateEvent(
      body,
      {
        'Webhook-Id': id,
        'Webhook-Timestamp': timestamp,
        'Webhook-Signature': signature,
      },
      SECRET
    )

    expect(event.type).toBe('subscription.created')
  })

  test('rejects missing signature headers', () => {
    expect(() => validateEvent(body, {}, SECRET)).toThrow(
      WebhookVerificationError
    )
  })

  test('throws when the signature is valid but the body is not JSON', () => {
    expect(() =>
      validateEvent('not json', signedHeaders('not json'), SECRET)
    ).toThrow()
  })
})
