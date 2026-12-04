/**
 * Log alert level: the minimum `system.text_log` level that raises the log
 * entries alert (#4445). Persisted via `/api/v1/health/log-alert-level`; with
 * no alert backend Save is disabled and the operator sets `alerts.yaml`
 * `logAlerts.minLevel` or `HEALTH_LOG_ALERT_MIN_LEVEL` instead.
 */

import { toast } from 'sonner'

import { canWriteHealthStore, HealthStoreNotice } from './health-store-notice'
import { OperatorManagedNotice } from './operator-managed-notice'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  LOG_ALERT_LEVELS,
  type LogAlertLevel,
  parseLogAlertLevel,
} from '@/lib/alerting/log-alert-level'
import { useHealthStoreAvailability } from '@/lib/health/store-availability'
import {
  useLogAlertLevelConfig,
  useLogAlertLevelMutation,
} from '@/lib/hooks/use-log-alert-level-config'
import { describeError } from '@/lib/swr/fetch-error'

export function LogAlertLevelPanel() {
  const { config, isLoading, error } = useLogAlertLevelConfig()
  const availability = useHealthStoreAvailability({ probeError: error })
  const canWrite = canWriteHealthStore(availability)
  const editable = config?.editable ?? true
  const { saveLevel } = useLogAlertLevelMutation()

  const [level, setLevel] = useState<LogAlertLevel>('Fatal')
  const [saving, setSaving] = useState(false)

  // Hydrate the draft from the server config whenever it (re)loads.
  useEffect(() => {
    if (config) setLevel(config.level)
  }, [config])

  const handleSave = async () => {
    setSaving(true)
    try {
      await saveLevel(level)
      toast.success('Log alert level saved')
    } catch (err) {
      toast.error('Failed to save log alert level', {
        description: describeError(err),
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Label className="text-sm font-medium">Minimum log level</Label>
          {config && !config.hasRow && config.source === 'file' && (
            <Badge variant="secondary">Configured in alerts.yaml</Badge>
          )}
          {config && !config.hasRow && config.source === 'env' && (
            <Badge variant="secondary">Configured via server env</Badge>
          )}
        </div>
        <span className="text-xs text-muted-foreground">
          Alert on server log entries at this level or more severe, counted over
          the last hour. Fatal alerts on Fatal only; Warning also alerts on
          Critical and Error.
        </span>
      </div>

      <Select
        value={level}
        onValueChange={(value) => {
          const next = parseLogAlertLevel(value)
          if (next) setLevel(next)
        }}
        disabled={isLoading || !editable}
      >
        <SelectTrigger className="max-w-[12rem]" aria-label="Minimum log level">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LOG_ALERT_LEVELS.map((l) => (
            <SelectItem key={l} value={l}>
              {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {editable ? (
        <>
          <HealthStoreNotice
            availability={availability}
            feature="Log alert level"
            className="text-xs"
          />

          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => void handleSave()}
              disabled={saving || !canWrite}
            >
              Save
            </Button>
          </div>
        </>
      ) : (
        <OperatorManagedNotice />
      )}
    </div>
  )
}
