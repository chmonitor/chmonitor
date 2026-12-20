import {
  draftFriendlyNote,
  extractVersionHighlights,
} from './draft-friendly-note'
import { describe, expect, test } from 'bun:test'

const CHANGELOG = `# Changelog

## [Unreleased]

## [0.3.16](https://example.test/compare) (2026-12-20)

### 🐛 Bug Fixes

* **alerts:** bound backup_log on DateTime64 to stop the TYPE_MISMATCH log ([#4534](https://example.test/4534)) ([f22dc12](https://example.test/f22dc12))
* **insights:** skip schema-advisor samples that touch a remote-engine database ([#4536](https://example.test/4536)) ([52f30bd](https://example.test/52f30bd))
* **peerdb:** report source slots once per peer, not per mirror ([#4537](https://example.test/4537)) ([21cc714](https://example.test/21cc714))

## [0.3.15](https://example.test/compare) (2026-12-15)

### 🐛 Bug Fixes

* **dashboard:** small code-shape fixes from the comment audit ([#4523](https://example.test/4523)) ([824da44](https://example.test/824da44))
`

// The release body's Highlights are an AI paraphrase; the blockquote is a
// release-level summary, not a change.
const RELEASE_BODY = `> This release enhances the insights and alert reporting capabilities of the dashboard.

### Highlights
- Improved reporting on source slots for peers, avoiding redundant counts.

## 🐛 Fixes
- Fix reporting of source slots to reflect counts once per peer instead of per mirror.
`

describe('draftFriendlyNote', () => {
  test('leads with the CHANGELOG entries for this version', () => {
    const note = draftFriendlyNote({
      version: '0.3.16',
      date: '2026-12-20',
      releaseBody: RELEASE_BODY,
      changelogMarkdown: CHANGELOG,
    })

    expect(note.bullets.slice(0, 3)).toEqual([
      'Bound backup_log on DateTime64 to stop the TYPE_MISMATCH log.',
      'Skip schema-advisor samples that touch a remote-engine database.',
      'Report source slots once per peer, not per mirror.',
    ])
    expect(note.bullets.length).toBeLessThanOrEqual(8)
    // The release body's Highlights restate the same PRs, so they are not
    // appended when the CHANGELOG entries exist.
    expect(note.bullets.join('\n')).not.toContain(
      'Improved reporting on source slots'
    )
  })

  test('drops the release-level summary instead of using it as a bullet', () => {
    const note = draftFriendlyNote({
      version: '0.3.16',
      date: '2026-12-20',
      releaseBody: RELEASE_BODY,
      changelogMarkdown: CHANGELOG,
    })

    const blob = `${note.summary}\n${note.bullets.join('\n')}`
    expect(blob).not.toMatch(/this release enhances/i)
  })

  test('falls back to the release body when the version is not in the CHANGELOG', () => {
    const note = draftFriendlyNote({
      version: '9.9.9',
      date: '2026-12-20',
      releaseBody: RELEASE_BODY,
      changelogMarkdown: CHANGELOG,
    })

    expect(note.bullets.length).toBeGreaterThan(0)
    expect(note.bullets.join('\n')).toContain('source slots')
  })

  test('extractVersionHighlights matches by normalized version', () => {
    expect(extractVersionHighlights(CHANGELOG, 'v0.3.15')).toEqual([
      'small code-shape fixes from the comment audit',
    ])
    expect(extractVersionHighlights(CHANGELOG, '1.2.3')).toEqual([])
  })
})
