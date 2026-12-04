/**
 * Client hooks for the notification limits (#4444), an instance setting
 * readable without a session.
 */

import { useQuery, useQueryClient } from '@tanstack/react-query'

import type {
  DeliveryLimits,
  NotificationLimits,
} from '@/lib/health/notification-limits'

import { apiFetch } from '@/lib/swr/api-fetch'
import { throwIfNotOk } from '@/lib/swr/fetch-error'

export interface NotificationLimitsConfig {
  saved: NotificationLimits
  /** What applies when a value is not saved: alerts.yaml, env or default. */
  inherited: DeliveryLimits
  effective: DeliveryLimits
  /** False when only the operator can set it (cloud). */
  editable: boolean
}

const ENDPOINT = '/api/v1/health/notification-limits'
export const NOTIFICATION_LIMITS_QUERY_KEY = [ENDPOINT] as const

export function useNotificationLimits() {
  const query = useQuery({
    queryKey: NOTIFICATION_LIMITS_QUERY_KEY,
    queryFn: async (): Promise<NotificationLimitsConfig> => {
      const response = await apiFetch(ENDPOINT)
      await throwIfNotOk(response, 'Failed to load notification limits')
      return (await response.json()) as NotificationLimitsConfig
    },
    staleTime: 30_000,
  })
  return {
    config: query.data,
    isLoading: query.isLoading,
    error: query.error,
  }
}

export function useNotificationLimitsMutation() {
  const queryClient = useQueryClient()

  const saveLimits = async (limits: NotificationLimits): Promise<void> => {
    const response = await apiFetch(ENDPOINT, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(limits),
    })
    await throwIfNotOk(response, 'Failed to save notification limits')
    await queryClient.invalidateQueries({
      queryKey: NOTIFICATION_LIMITS_QUERY_KEY,
    })
  }

  return { saveLimits }
}
