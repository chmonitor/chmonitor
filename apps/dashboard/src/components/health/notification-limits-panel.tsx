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
import {
  isNotConfiguredError,
  useHealthStoreAvailability,
} from '@/lib/health/store-availability'
import {
  useNotificationLimits,
  useNotificationLimitsMutation,
} from '@/lib/hooks/use-notification-limits'
import { describeError } from '@/lib/swr/fetch-error'

/**
 * What one draft field currently means. `untouched` is never `null`: a blank
 * field keeps the server value unless the user emptied a field that had one
 * (an explicit clear, the only way to produce `null`).
 */
type DraftValue =
  | { state: 'untouched' }
  | { state: 'invalid' }
  | { state: 'value'; value: number }

function parseDraft(draft: string): DraftValue {
  const trimmed = draft.trim()
  if (trimmed === '') return { state: 'untouched' }
  const value = Number(trimmed)
  // `0` is valid: the API defines it as "cap off" / "fixed interval".
  if (!Number.isFinite(value) || value < 0) return { state: 'invalid' }
  return { state: 'value', value }
}

/**
 * The value to send for one field. The PUT contract requires both keys, so an
 * untouched field sends the saved value back (omitting it is a 400 and `null`
 * would clear it); a field the user emptied on purpose sends `null`, which the
 * API reads as "use the server value".
 */
function resolveField(
  parsed: DraftValue,
  clearedOnPurpose: boolean,
  savedValue: number | null
): number | null {
  if (parsed.state === 'value') return parsed.value
  return clearedOnPurpose ? null : savedValue
}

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
  error,
  onChange,
}: {
  id: string
  label: string
  help: string
  value: string
  placeholder: string
  disabled: boolean
  error?: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-[16rem]"
      />
      {error ? (
        <span className="text-xs text-destructive" data-limit-field-error={id}>
          {error}
        </span>
      ) : null}
      <span className="text-xs text-muted-foreground">{help}</span>
    </div>
  )
}

const INVALID_FIELD_TEXT = 'Enter a number of 0 or more'

export function NotificationLimitsPanel() {
  const { config, isLoading, error } = useNotificationLimits()
  const availability = useHealthStoreAvailability({ probeError: error })
  const { saveLimits } = useNotificationLimitsMutation()
  const editable = config?.editable ?? true
  const canWrite = editable && canWriteHealthStore(availability)

  const [cap, setCap] = useState('')
  const [backoff, setBackoff] = useState('')
  /** The hydrated drafts, to tell an untouched blank from a deliberate clear. */
  const [initial, setInitial] = useState({ cap: '', backoff: '' })
  const [saving, setSaving] = useState(false)

  // Hydrate the draft from the server config whenever it (re)loads. A
  // read-only panel shows the values in force instead of empty fields.
  useEffect(() => {
    if (!config) return
    const shown = config.editable ? config.saved : config.effective
    const nextCap = shown.maxPerDestination?.toString() ?? ''
    const nextBackoff = shown.backoffMaxMinutes?.toString() ?? ''
    setCap(nextCap)
    setBackoff(nextBackoff)
    setInitial({ cap: nextCap, backoff: nextBackoff })
  }, [config])

  const capParsed = parseDraft(cap)
  const backoffParsed = parseDraft(backoff)
  const capInvalid = capParsed.state === 'invalid'
  const backoffInvalid = backoffParsed.state === 'invalid'

  // A failed GET leaves the fields blank; saving then would clear both saved
  // limits. A 501 is the store saying it is not configured (handled by the
  // availability notice), anything else is a load failure we must surface.
  const loadFailed = error != null && !isNotConfiguredError(error)
  const loadErrorDetail = loadFailed ? describeError(error) : undefined
  const loadErrorText = loadFailed
    ? `Could not load notification limits${loadErrorDetail ? `: ${loadErrorDetail}` : ''}. Reload the page before saving.`
    : null

  const handleSave = async () => {
    if (capInvalid || backoffInvalid || loadFailed) return
    const saved = config?.saved ?? {
      maxPerDestination: null,
      backoffMaxMinutes: null,
    }
    const parsed = notificationLimitsSchema.safeParse({
      maxPerDestination: resolveField(
        capParsed,
        capParsed.state === 'untouched' && initial.cap !== '',
        saved.maxPerDestination
      ),
      backoffMaxMinutes: resolveField(
        backoffParsed,
        backoffParsed.state === 'untouched' && initial.backoff !== '',
        saved.backoffMaxMinutes
      ),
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
  const saveDisabled =
    saving ||
    isLoading ||
    !canWrite ||
    capInvalid ||
    backoffInvalid ||
    loadFailed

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
        error={capInvalid ? INVALID_FIELD_TEXT : undefined}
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
        error={backoffInvalid ? INVALID_FIELD_TEXT : undefined}
        onChange={setBackoff}
      />

      {loadErrorText ? (
        <p
          role="alert"
          className="text-xs text-destructive"
          data-limits-load-error=""
        >
          {loadErrorText}
        </p>
      ) : null}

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
              disabled={saveDisabled}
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
