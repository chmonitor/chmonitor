/**
 * Notification limits: the per-destination cap and the reminder back-off cap
 * (#4444). A blank field keeps the server value (`alerts.yaml`, env or
 * default). Persisted via `/api/v1/health/notification-limits`. In cloud the
 * panel is read-only and shows the operator's values.
 */

import { toast } from 'sonner'

import { canWriteHealthStore, HealthStoreNotice } from './health-store-notice'
import { OperatorManagedNotice } from './operator-managed-notice'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  type DeliveryLimits,
  notificationLimitsSchema,
} from '@/lib/health/notification-limits'
import { useHealthStoreAvailability } from '@/lib/health/store-availability'
import {
  useNotificationLimits,
  useNotificationLimitsMutation,
} from '@/lib/hooks/use-notification-limits'
import { describeError } from '@/lib/swr/fetch-error'

/** Blank = not saved; anything else must be a number the schema accepts. */
const toValue = (draft: string) => (draft.trim() === '' ? null : Number(draft))

function backoffDefaultText(inherited: DeliveryLimits): string {
  const value = inherited.backoffMaxMinutes
  return inherited.backoffExplicit ? `${value}` : `${value}, warnings only`
}

function LimitField({
  id,
  label,
  help,
  value,
  placeholder,
  disabled,
  onChange,
}: {
  id: string
  label: string
  help: string
  value: string
  placeholder: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        min={0}
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-[16rem]"
      />
      <span className="text-xs text-muted-foreground">{help}</span>
    </div>
  )
}

export function NotificationLimitsPanel() {
  const { config, isLoading, error } = useNotificationLimits()
  const availability = useHealthStoreAvailability({ probeError: error })
  const { saveLimits } = useNotificationLimitsMutation()
  const editable = config?.editable ?? true
  const canWrite = editable && canWriteHealthStore(availability)

  const [cap, setCap] = useState('')
  const [backoff, setBackoff] = useState('')
  const [saving, setSaving] = useState(false)

  // Hydrate the draft from the server config whenever it (re)loads. A
  // read-only panel shows the values in force instead of empty fields.
  useEffect(() => {
    if (!config) return
    const shown = config.editable ? config.saved : config.effective
    setCap(shown.maxPerDestination?.toString() ?? '')
    setBackoff(shown.backoffMaxMinutes?.toString() ?? '')
  }, [config])

  const handleSave = async () => {
    const parsed = notificationLimitsSchema.safeParse({
      maxPerDestination: toValue(cap),
      backoffMaxMinutes: toValue(backoff),
    })
    if (!parsed.success) {
      toast.error('Use whole numbers of 0 or more, or leave a field blank')
      return
    }
    setSaving(true)
    try {
      await saveLimits(parsed.data)
      toast.success('Notification limits saved')
    } catch (err) {
      toast.error('Failed to save notification limits', {
        description: describeError(err),
      })
    } finally {
      setSaving(false)
    }
  }

  const disabled = isLoading || !editable

  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <LimitField
        id="alert-max-per-destination"
        label="Messages per destination in one check"
        help="Further alerts for that destination go out as one summary. 0 turns the cap off. Critical alerts, PagerDuty, Opsgenie and Twilio are never capped."
        value={cap}
        placeholder={
          config ? `Default: ${config.inherited.maxPerDestination}` : ''
        }
        disabled={disabled}
        onChange={setCap}
      />
      <LimitField
        id="alert-backoff-max-minutes"
        label="Longest gap between reminders (minutes)"
        help="Reminders for an alert that stays open double up to this gap. 0 keeps a fixed interval. A value saved here also applies to critical alerts."
        value={backoff}
        placeholder={
          config ? `Default: ${backoffDefaultText(config.inherited)}` : ''
        }
        disabled={disabled}
        onChange={setBackoff}
      />

      {editable ? (
        <>
          <HealthStoreNotice
            availability={availability}
            feature="Notification limits"
            className="text-xs"
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => void handleSave()}
              disabled={saving || isLoading || !canWrite}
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
