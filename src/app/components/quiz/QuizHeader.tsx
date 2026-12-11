import { progressStepClass } from '@/lib/quizAnswer'
import { isBigQuestion } from '@/lib/scoring'
import type { PlayableQuestion } from '@/lib/types'

/** The progress bar, "Question n of N", the Big question or slow-mo note, and the clock. */
export function QuizHeader({
  questions,
  marks,
  index,
  slowed,
  limit,
  showClock,
  secondsLeft,
}: {
  questions: readonly PlayableQuestion[]
  marks: readonly boolean[]
  index: number
  slowed: boolean
  /** This question's seconds, or null with no timer. */
  limit: number | null
  showClock: boolean
  secondsLeft: number | null
}) {
  return (
    <>
      <ol className="quiz-progress" aria-hidden="true">
        {questions.map((q, i) => (
          <li key={q.id} className={progressStepClass(i, marks, index)} />
        ))}
      </ol>
      <div className="quiz-top">
        <span className="num">
          Question {index + 1} of {questions.length}
        </span>
        {isBigQuestion(index + 1) ? (
          <span className="quiz-big">Big question: double points</span>
        ) : (
          slowed && limit !== null && <span className="quiz-big">Slow-mo: more time</span>
        )}
        {showClock && (
          <span
            className={
              secondsLeft !== null && secondsLeft <= 5
                ? 'quiz-time quiz-time--low num'
                : 'quiz-time num'
            }
          >
            {secondsLeft} s
          </span>
        )}
      </div>
    </>
  )
}
