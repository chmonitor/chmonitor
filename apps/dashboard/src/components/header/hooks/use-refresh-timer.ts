import { useCallback, useEffect, useRef, useState } from 'react'

export interface UseRefreshTimerOptions {
  interval?: number
  onRefresh?: () => void
  enabled?: boolean
}

export interface UseRefreshTimerReturn {
  remaining: number
  isPaused: boolean
  pause: () => void
  resume: () => void
  reset: () => void
  progress: number
}

const DEFAULT_INTERVAL = 60000 // 1 minute
const TICK_RATE = 1000 // 1 second

export function useRefreshTimer({
  interval: intervalMs = DEFAULT_INTERVAL,
  onRefresh,
  enabled = true,
}: UseRefreshTimerOptions = {}): UseRefreshTimerReturn {
  const initialSeconds = Math.floor(intervalMs / 1000)
  const [remaining, setRemaining] = useState(initialSeconds)
  const [isPaused, setIsPaused] = useState(false)

  const isRefreshingRef = useRef(false)
  const animationFrameRef = useRef<number | undefined>(undefined)

  const reset = () => {
    setRemaining(initialSeconds)
    isRefreshingRef.current = false
  }

  const pause = () => {
    setIsPaused(true)
  }

  const resume = () => {
    setIsPaused(false)
  }

  const triggerRefresh = useCallback(() => {
    if (isRefreshingRef.current) return

    isRefreshingRef.current = true
    onRefresh?.()

    setTimeout(() => {
      isRefreshingRef.current = false
    }, 1000)
  }, [onRefresh])

  useEffect(() => {
    setRemaining(Math.floor(intervalMs / 1000))
  }, [intervalMs])

  useEffect(() => {
    if (!enabled || isPaused) {
      return
    }

    let lastTime = Date.now()

    const tick = () => {
      const now = Date.now()
      const elapsed = now - lastTime

      if (elapsed >= TICK_RATE) {
        setRemaining((prev) => Math.max(prev - 1, 0))
        lastTime = now
      }

      animationFrameRef.current = requestAnimationFrame(tick)
    }

    animationFrameRef.current = requestAnimationFrame(tick)

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [enabled, isPaused])

  // The tick only counts down; the refresh fires here once the countdown
  // reaches zero, then restarts it. Keeping the side effect out of the state
  // updater makes the updater pure (safe under StrictMode/concurrent renders).
  useEffect(() => {
    if (remaining !== 0) return
    triggerRefresh()
    setRemaining(initialSeconds)
  }, [remaining, initialSeconds, triggerRefresh])

  const progress = enabled ? (initialSeconds - remaining) / initialSeconds : 0

  return {
    remaining: enabled ? remaining : 0,
    isPaused,
    pause,
    resume,
    reset,
    progress,
  }
}
