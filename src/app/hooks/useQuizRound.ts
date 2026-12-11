import { useCallback, useState } from 'react'
import type { MutableRefObject } from 'react'
import { playSound } from '@/games/sound'
import { checkAnswer, startingList } from '@/lib/quizAnswer'
import type { QuizAnswer } from '@/lib/quizAnswer'
import { SLOWMO_FACTOR } from '@/lib/scoring'
import type {
  AnswerResult,
  AnswerSubmission,
  GameResult,
  PlayableQuestion,
  ScoreUpdate,
} from '@/lib/types'

export type QuizPhase = 'answering' | 'checking' | 'result'

type Options = {
  questions: readonly PlayableQuestion[]
  timeLimitSeconds: number | null
  onAnswer: (answer: AnswerSubmission) => Promise<AnswerResult>
  onScoreChange?: (update: ScoreUpdate) => void
  onComplete?: (result: GameResult) => void
  /** When the question on screen appeared (performance.now), for the time taken. */
  shownAt: MutableRefObject<number>
}

/**
 * One play of the Quiz game: which question is on screen, what the student has put in, the
 * graded result, the score and the right/wrong marks, and slow-mo time earned by a streak.
 */
export function useQuizRound({
  questions,
  timeLimitSeconds,
  onAnswer,
  onScoreChange,
  onComplete,
  shownAt,
}: Options) {
  const total = questions.length
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<QuizPhase>('answering')
  const [picks, setPicks] = useState<number[]>([])
  const [typed, setTyped] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [score, setScore] = useState(0)
  // Right or wrong per answered question, for the progress bar.
  const [marks, setMarks] = useState<boolean[]>([])
  // Slow-mo (earned by a streak, decided by the server): this question has more time.
  const [slowed, setSlowed] = useState(false)
  const limit = timeLimitSeconds === null ? null : timeLimitSeconds * (slowed ? SLOWMO_FACTOR : 1)
  const [secondsLeft, setSecondsLeft] = useState(limit)
  const question: PlayableQuestion | undefined = questions[index]
  // Put in order: the items as the student has arranged them. Matching: the pick for each left.
  const [order, setOrder] = useState<string[]>(() => startingList(questions[0]))
  const [matches, setMatches] = useState<string[]>(() => startingList(questions[0]))

  const submit = useCallback(
    (answer: QuizAnswer) => {
      if (!question || phase !== 'answering') return
      setPhase('checking')
      setHint(null)
      onAnswer({
        questionId: question.id,
        elapsedMs: performance.now() - shownAt.current,
        ...answer,
      }).then(
        (graded) => {
          const nextScore = score + (graded.isCorrect ? 1 : 0)
          setResult(graded)
          setScore(nextScore)
          setMarks((m) => [...m, graded.isCorrect])
          setPhase('result')
          playSound(graded.isCorrect ? 'correct' : 'wrong')
          onScoreChange?.({ score: nextScore, answered: index + 1, total })
        },
        () => {
          setPhase('answering')
          setHint("Oops! That didn't go through. Try again.")
        },
      )
    },
    [question, phase, onAnswer, score, index, total, onScoreChange, shownAt],
  )

  function next() {
    if (index + 1 >= total) {
      playSound('finish')
      onComplete?.({ score, total })
      return
    }
    setIndex(index + 1)
    setOrder(startingList(questions[index + 1]))
    setMatches(startingList(questions[index + 1]))
    setPhase('answering')
    setPicks([])
    setTyped('')
    setHint(null)
    setResult(null)
    const slow = result?.slowmo === true
    setSlowed(slow)
    setSecondsLeft(timeLimitSeconds === null ? null : timeLimitSeconds * (slow ? SLOWMO_FACTOR : 1))
  }

  /** Check: sends the answer, or says what's missing. */
  function check() {
    if (!question) return
    const checked = checkAnswer(question, { picks, order, matches, typed })
    if ('hint' in checked) setHint(checked.hint)
    else submit(checked.answer)
  }

  function togglePick(i: number) {
    setPicks(picks.includes(i) ? picks.filter((p) => p !== i) : [...picks, i])
  }

  return {
    index,
    total,
    question,
    phase,
    picks,
    togglePick,
    typed,
    setTyped,
    order,
    setOrder,
    matches,
    setMatches,
    hint,
    result,
    marks,
    slowed,
    limit,
    secondsLeft,
    setSecondsLeft,
    submit,
    next,
    check,
  }
}

export type QuizRound = ReturnType<typeof useQuizRound>
