import { useEffect, useRef, useState } from 'react'

interface UseErrorCountdownOptions {
  onCountdownComplete?: () => void
  initialSeconds?: number
}

export function useErrorCountdown({
  onCountdownComplete,
  initialSeconds = 30,
}: UseErrorCountdownOptions = {}) {
  const [countdown, setCountdown] = useState(initialSeconds)

  // The latest callback, kept in a ref so a new function identity on every
  // render never becomes a dependency of the interval effect (which would
  // tear the timer down and restart it).
  const onCompleteRef = useRef(onCountdownComplete)
  useEffect(() => {
    onCompleteRef.current = onCountdownComplete
  }, [onCountdownComplete])

  // The updater stays PURE: React may invoke it twice (StrictMode, concurrent
  // replay), so it only decrements and clamps, never calls the callback.
  const running = countdown > 0
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      setCountdown((prev) => Math.max(prev - 1, 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [running])

  // Completion runs outside the updater, exactly once per countdown: the
  // effect watches the value reach 0, and the ref pins a single fire even if
  // the effect is replayed.
  const completedRef = useRef(false)
  useEffect(() => {
    if (countdown > 0) {
      completedRef.current = false
      return
    }
    if (completedRef.current) return
    completedRef.current = true
    onCompleteRef.current?.()
  }, [countdown])

  const resetCountdown = () => setCountdown(initialSeconds)

  return { countdown, resetCountdown }
}
