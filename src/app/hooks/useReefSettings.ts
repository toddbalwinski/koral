import { useState } from 'react'
import { setReefGoal, setReefNameTags, setReefPaused } from '@/lib/classes'
import type { ReefGoal } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'

const NO_GOAL: ReefGoal = { stars: null, reward: null, by: null }

/**
 * A teacher's class reef switches (pause building, name tags) and the class goal with its
 * draft. Saving errors go to `setError`, which a success clears.
 */
export function useReefSettings(
  classId: string,
  settings: { paused: boolean; nameTags: boolean } | undefined,
  goal: ReefGoal | null,
  setError: (message: string | null) => void,
) {
  const [paused, setPaused] = useState(settings?.paused ?? false)
  const [nameTags, setNameTags] = useState(settings?.nameTags ?? true)
  const [classGoal, setClassGoal] = useState<ReefGoal | null>(goal?.stars ? goal : null)
  const [goalDraft, setGoalDraft] = useState<ReefGoal | null>(null)

  /** Flips a reef switch, showing the new state at once and undoing it if saving fails. */
  async function flip(
    save: (on: boolean) => Promise<void>,
    set: (on: boolean) => void,
    on: boolean,
  ) {
    set(on)
    try {
      await save(on)
      setError(null)
    } catch (err) {
      set(!on)
      setError(errorMessage(err))
    }
  }

  function saveGoal(next: ReefGoal) {
    void setReefGoal(classId, next).then(
      () => {
        setClassGoal(next.stars ? next : null)
        setGoalDraft(null)
        setError(null)
      },
      (err: unknown) => setError(errorMessage(err)),
    )
  }

  function clearGoal() {
    void setReefGoal(classId, NO_GOAL).then(
      () => setClassGoal(null),
      (err: unknown) => setError(errorMessage(err)),
    )
  }

  return {
    paused,
    nameTags,
    togglePaused: () => void flip((on) => setReefPaused(classId, on), setPaused, !paused),
    toggleNameTags: () => void flip((on) => setReefNameTags(classId, on), setNameTags, !nameTags),
    classGoal,
    goalDraft,
    setGoalDraft,
    startGoal: () => setGoalDraft(classGoal ?? NO_GOAL),
    saveGoal,
    clearGoal,
  }
}

export type ReefSettings = ReturnType<typeof useReefSettings>
