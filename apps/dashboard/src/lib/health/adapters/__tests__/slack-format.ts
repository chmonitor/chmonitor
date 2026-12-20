/**
 * Slack format lint shared by the Slack payload tests (maintainer rule: Slack
 * alert messages are short plain text, never tables or Block Kit).
 *
 * `slackFormatProblems` reports everything that would make a message look
 * like a table or a card: Block Kit keys, pipe-separated rows, bold markers,
 * code fences, emoji, and text over the length cap.
 */

/** Longest alert message the tests accept, header lines and link included. */
export const SLACK_TEXT_MAX_CHARS = 900

/** The only keys a plain-text Slack alert body may carry. */
const ALLOWED_KEYS = new Set([
  'text',
  'mrkdwn',
  'thread_ts',
  'reply_broadcast',
  'channel',
  'ts',
])

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u

/** Every problem found in one Slack payload; an empty list means it is clean. */
export function slackFormatProblems(payload: unknown): string[] {
  if (typeof payload !== 'object' || payload === null) {
    return ['payload is not an object']
  }
  const problems: string[] = []
  const body = payload as Record<string, unknown>
  for (const key of Object.keys(body)) {
    if (!ALLOWED_KEYS.has(key)) problems.push(`unexpected key "${key}"`)
  }
  if (body.mrkdwn !== false) problems.push('mrkdwn is not switched off')
  const text = body.text
  if (typeof text !== 'string' || text.trim() === '') {
    problems.push('text is empty')
    return problems
  }
  if (text.length > SLACK_TEXT_MAX_CHARS) {
    problems.push(`text is ${text.length} chars, max ${SLACK_TEXT_MAX_CHARS}`)
  }
  for (const line of text.split('\n')) {
    if (line.includes('|')) problems.push(`table pipe in "${line}"`)
  }
  if (text.includes('*')) problems.push('bold marker')
  if (text.includes('`')) problems.push('code marker')
  if (EMOJI.test(text)) problems.push('emoji')
  return problems
}
