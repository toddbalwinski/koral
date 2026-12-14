import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '@/lib/errors'
import { reportError } from '@/lib/errorReporting'
import type { FinishedRound, PlayRound } from '@/lib/play'
import type { GameResult } from '@/lib/types'

type SaveState = { status: 'idle' | 'saving' | 'saved' } | { status: 'error'; message: string }

/**
 * The end of a round: the game's result, saving it (with a retry on failure), and the end
 * screen, which waits for the scene's short "Level complete!" moment.
 */
export function useRoundFinish(
  play: PlayRound,
  round: number,
  onSaved?: () => void,
  onFailure?: (error: unknown) => void,
) {
  const [result, setResult] = useState<GameResult | null>(null)
  const [save, setSave] = useState<SaveState>({ status: 'idle' })
  const [final, setFinal] = useState<FinishedRound | null>(null)
  const [showEnd, setShowEnd] = useState(false)

  // Show the end screen a moment after the game ends; cancelled if a new round starts first.
  const finished = result !== null
  useEffect(() => {
    if (!finished) return
    const timer = window.setTimeout(() => setShowEnd(true), 1200)
    return () => window.clearTimeout(timer)
  }, [finished, round])

  const finish = useCallback(() => {
    if (play.saves) setSave({ status: 'saving' })
    play.finish().then(
      (final) => {
        setResult(final)
        setFinal(final)
        if (!play.saves) return
        setSave({ status: 'saved' })
        onSaved?.()
      },
      (error: unknown) => {
        reportError(error, 'Save failed')
        setSave({ status: 'error', message: errorMessage(error) })
        onFailure?.(error)
      },
    )
  }, [play, onSaved, onFailure])

  const handleComplete = useCallback(
    (finished: GameResult) => {
      setResult(finished)
      finish()
    },
    [finish],
  )

  /** A new round starts unfinished. */
  function reset() {
    setFinal(null)
    setShowEnd(false)
    setResult(null)
    setSave({ status: 'idle' })
  }

  return { result, save, final, showEnd, finish, handleComplete, reset }
}
