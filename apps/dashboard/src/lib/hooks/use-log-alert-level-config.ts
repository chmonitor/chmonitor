/**
 * Client hooks for the log alert level setting (#4445), an instance setting
 * readable without a session.
 */

import { useQuery, useQueryClient } from '@tanstack/react-query'

import type { LogAlertLevel } from '@/lib/alerting/log-alert-level'

import { LOG_ALERT_LEVELS } from '@/lib/alerting/log-alert-level'
import { apiFetch } from '@/lib/swr/api-fetch'
import { throwIfNotOk } from '@/lib/swr/fetch-error'

export interface LogAlertLevelConfig {
  level: LogAlertLevel
  source: 'd1' | 'file' | 'env' | 'default'
  /** Whether a saved row exists (vs. reflecting env or the default). */
  hasRow: boolean
  envLevel: LogAlertLevel | null
  /** False when only the operator can set it (cloud). */
  editable: boolean
}

export const LOG_ALERT_LEVEL_QUERY_KEY = [
  '/api/v1/health/log-alert-level',
] as const

export function useLogAlertLevelConfig(enabled = true) {
  const query = useQuery({
    queryKey: LOG_ALERT_LEVEL_QUERY_KEY,
    queryFn: async (): Promise<LogAlertLevelConfig> => {
      const response = await apiFetch('/api/v1/health/log-alert-level')
      await throwIfNotOk(response, 'Failed to load log alert level')
      const json = (await response.json()) as Partial<LogAlertLevelConfig>
      return {
        level: json.level ?? LOG_ALERT_LEVELS[0],
        source: json.source ?? 'default',
        hasRow: json.hasRow ?? false,
        envLevel: json.envLevel ?? null,
        editable: json.editable ?? true,
      }
    },
    enabled,
    staleTime: 30_000,
  })

  return {
    config: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  }
}

export function useLogAlertLevelMutation() {
  const queryClient = useQueryClient()

  const saveLevel = async (level: LogAlertLevel): Promise<void> => {
    const response = await apiFetch('/api/v1/health/log-alert-level', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ level }),
    })
    await throwIfNotOk(response, 'Failed to save log alert level')
    await queryClient.invalidateQueries({ queryKey: LOG_ALERT_LEVEL_QUERY_KEY })
  }

  return { saveLevel }
}
