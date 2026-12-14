import { useMemo, useState } from 'react'
import { reportError } from '@/lib/errorReporting'
import type { PlayRound } from '@/lib/play'
import { retrying, withTimeout } from '@/lib/retry'
import type { shuffleRound } from '@/lib/shuffle'
import type { AnswerSubmission } from '@/lib/types'

/**
 * A round's answers as they are graded: how many, misses, reasons, the streak, points, and
 * offline waits. `onFailure` hears about an answer that failed for good.
 */
export function useAnswerTally(
  play: PlayRound,
  shuffle: ReturnType<typeof shuffleRound>,
  onFailure?: (error: unknown) => void,
) {
  const [answered, setAnswered] = useState(0)
  const [missed, setMissed] = useState<string[]>([])
  // question id -> why the right answer is right, for the end screen's practice list.
  const [explanations, setExplanations] = useState<Record<string, string>>({})
  const [offline, setOffline] = useState(false)
  const [streak, setStreak] = useState(0)
  const [points, setPoints] = useState(0)

  // Grades through the shuffle mapping, and tracks misses and the current streak. A slow
  // school network shouldn't leave a child staring at a frozen game: after 15 s the answer
  // fails and the game asks to try again.
  const onAnswer = useMemo(() => {
    const grade = shuffle.wrapGrade(play.grade)
    return async (answer: AnswerSubmission) => {
      // On a dropped connection the answer keeps retrying (safe: the server keeps one per question).
      const result = await retrying(() => withTimeout(grade(answer), 15_000), {
        onWaiting: setOffline,
      }).catch((error: unknown) => {
        reportError(error, 'Answer failed')
        onFailure?.(error)
        throw error
      })
      setAnswered((n) => n + 1)
      setStreak((s) => (result.isCorrect ? s + 1 : 0))
      setPoints((p) => p + result.points)
      if (!result.isCorrect)
        setMissed((m) => (m.includes(result.questionId) ? m : [...m, result.questionId]))
      const why = result.explanation
      if (why) setExplanations((e) => ({ ...e, [result.questionId]: why }))
      return result
    }
  }, [shuffle, play, onFailure])

  /** A new round starts with nothing tallied. */
  function reset() {
    setAnswered(0)
    setMissed([])
    setExplanations({})
    setStreak(0)
    setPoints(0)
  }

  return { answered, missed, explanations, offline, streak, points, onAnswer, reset }
}
