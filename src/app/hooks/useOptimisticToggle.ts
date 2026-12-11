import { useState } from 'react'
import { errorMessage } from '@/lib/errors'

/**
 * An on/off class setting that flips at once and saves in the background; if saving fails it
 * flips back and reports the error (`onError(null)` clears the last one first).
 */
export function useOptimisticToggle(
  initial: boolean,
  save: (on: boolean) => Promise<unknown>,
  onError: (message: string | null) => void,
) {
  const [on, setOn] = useState(initial)
  async function toggle(next: boolean) {
    setOn(next)
    onError(null)
    try {
      await save(next)
    } catch (err) {
      setOn(!next)
      onError(errorMessage(err))
    }
  }
  return [on, toggle] as const
}
