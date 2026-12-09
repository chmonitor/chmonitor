import { createLogger } from './log'
import { afterEach, describe, expect, it, spyOn } from 'bun:test'

describe('createLogger', () => {
  const spies: ReturnType<typeof spyOn>[] = []

  function spyOnLevel(level: 'info' | 'warn' | 'error') {
    const spy = spyOn(console, level).mockImplementation(() => {})
    spies.push(spy)
    return spy
  }

  afterEach(() => {
    for (const spy of spies) spy.mockRestore()
    spies.length = 0
  })

  it('emits one JSON line with level, event, requestId and fields', () => {
    const info = spyOnLevel('info')

    createLogger('req-1').info('issue_created', { url: 'u' })

    expect(info).toHaveBeenCalledTimes(1)
    const line = info.mock.calls[0][0] as string
    expect(line).not.toContain('\n')
    expect(JSON.parse(line)).toEqual({
      level: 'info',
      event: 'issue_created',
      requestId: 'req-1',
      url: 'u',
    })
  })

  it('routes warn and error to their console methods', () => {
    const warn = spyOnLevel('warn')
    const error = spyOnLevel('error')
    const log = createLogger('req-2')

    log.warn('rejected_sender', { sender: 'a@b' })
    log.error('missing_config', { key: 'GITHUB_TOKEN' })

    expect(warn).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalledTimes(1)
    expect(JSON.parse(warn.mock.calls[0][0] as string)).toEqual({
      level: 'warn',
      event: 'rejected_sender',
      requestId: 'req-2',
      sender: 'a@b',
    })
    expect(JSON.parse(error.mock.calls[0][0] as string)).toEqual({
      level: 'error',
      event: 'missing_config',
      requestId: 'req-2',
      key: 'GITHUB_TOKEN',
    })
  })
})
