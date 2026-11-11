import { useCallback, useEffect, useState } from 'react'
import type { DependencyList } from 'react'
import { reportError } from '@/lib/errorReporting'

type AsyncState<T> = {
  data: T | undefined
  error: unknown
  loading: boolean
}

/**
 * Runs `load` on mount and whenever `deps` change. `reload()` runs it again,
 * keeping the previous data on screen until the new data arrives.
 */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<AsyncState<T>>({ data: undefined, error: null, loading: true })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => {
        if (!cancelled) setState({ data, error: null, loading: false })
      },
      (error: unknown) => {
        reportError(error, 'Load failed')
        if (!cancelled) setState((prev) => ({ ...prev, error, loading: false }))
      },
    )
    return () => {
      cancelled = true
    }
    // `load` is a new closure every render; callers list what it reads in `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  return { ...state, reload }
}
