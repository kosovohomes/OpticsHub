'use client'

/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from 'react'

export type ApiState<T> = { data: T | null; loading: boolean; error: string | null; refresh: () => void }

/** Minimal data-fetching hook (avoid pulling a full client data library). */
export function useApi<T>(fn: () => Promise<T>, deps: unknown[] = [], enabled = true): ApiState<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState<boolean>(enabled)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    setError(null)
    fn()
      .then((d) => {
        if (alive) setData(d)
      })
      .catch((e: Error) => {
        if (alive) setError(e.message)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
    // deps are provided by the caller; `fn` is expected to be stable (useCallback)
     
  }, [...deps, enabled, tick])

  const refresh = useCallback(() => setTick((t) => t + 1), [])
  return { data, loading, error, refresh }
}
