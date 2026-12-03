/**
 * Slack format lint shared by the Slack payload tests (maintainer rule: Slack
 * messages are Slack-native, never tables).
 *
 * `slackFormatProblems` walks every string and block in a payload and reports
 * the layouts Slack renders badly: pipe-separated rows, fenced code blocks, a
 * "table" block, and text over Slack's limits.
 */

const SECTION_TEXT_MAX = 3000
const FIELD_TEXT_MAX = 2000
const FIELDS_MAX = 10
const BLOCKS_MAX = 50
const CONTEXT_ELEMENTS_MAX = 10

interface Node {
  [key: string]: unknown
}

function isNode(v: unknown): v is Node {
  return typeof v === 'object' && v !== null
}

/** Every problem found in one Slack payload; an empty list means it is clean. */
export function slackFormatProblems(payload: unknown): string[] {
  const problems: string[] = []

  const lintText = (text: string, where: string) => {
    for (const line of text.split('\n')) {
      if ((line.match(/ \| /g) ?? []).length >= 2) {
        problems.push(`${where}: pipe-separated row "${line}"`)
      }
    }
    if (text.includes('```')) problems.push(`${where}: fenced code block`)
  }

  const lintBlocks = (blocks: unknown, where: string) => {
    if (!Array.isArray(blocks)) return
    if (blocks.length > BLOCKS_MAX) {
      problems.push(`${where}: ${blocks.length} blocks, max ${BLOCKS_MAX}`)
    }
    blocks.forEach((block, i) => {
      if (!isNode(block)) return
      const at = `${where}[${i}:${String(block.type)}]`
      if (block.type === 'table') problems.push(`${at}: table block`)
      const text = block.text
      if (isNode(text) && typeof text.text === 'string') {
        lintText(text.text, at)
        if (text.text.length > SECTION_TEXT_MAX) {
          problems.push(
            `${at}: text ${text.text.length} chars, max ${SECTION_TEXT_MAX}`
          )
        }
      }
      if (Array.isArray(block.fields)) {
        if (block.fields.length > FIELDS_MAX) {
          problems.push(
            `${at}: ${block.fields.length} fields, max ${FIELDS_MAX}`
          )
        }
        for (const f of block.fields) {
          if (!isNode(f) || typeof f.text !== 'string') continue
          lintText(f.text, `${at}.field`)
          if (f.text.length > FIELD_TEXT_MAX) {
            problems.push(
              `${at}.field: ${f.text.length} chars, max ${FIELD_TEXT_MAX}`
            )
          }
        }
      }
      if (Array.isArray(block.elements)) {
        if (block.elements.length > CONTEXT_ELEMENTS_MAX) {
          problems.push(`${at}: too many elements`)
        }
        for (const e of block.elements) {
          if (isNode(e) && typeof e.text === 'string')
            lintText(e.text, `${at}.element`)
        }
      }
    })
  }

  if (!isNode(payload)) return ['payload is not an object']
  if (typeof payload.text === 'string') lintText(payload.text, 'text')
  lintBlocks(payload.blocks, 'blocks')
  if (Array.isArray(payload.attachments)) {
    payload.attachments.forEach((a, i) => {
      if (isNode(a)) lintBlocks(a.blocks, `attachments[${i}].blocks`)
    })
  }
  return problems
}
