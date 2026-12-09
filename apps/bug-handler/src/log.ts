type Level = 'info' | 'warn' | 'error'

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void
  warn(event: string, fields?: Record<string, unknown>): void
  error(event: string, fields?: Record<string, unknown>): void
}

/** One JSON line per event, matching the NDJSON shape used by sibling Workers. */
export function createLogger(requestId: string): Logger {
  const emit = (
    level: Level,
    event: string,
    fields?: Record<string, unknown>
  ) => console[level](JSON.stringify({ level, event, requestId, ...fields }))
  return {
    info: (event, fields) => emit('info', event, fields),
    warn: (event, fields) => emit('warn', event, fields),
    error: (event, fields) => emit('error', event, fields),
  }
}
