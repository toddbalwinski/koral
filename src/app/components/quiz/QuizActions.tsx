import { feedbackLine } from '@/lib/quizAnswer'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'
import type { QuizPhase } from '@/app/hooks/useQuizRound'

/** Under the answer: feedback and Next once graded; before that a hint and Check. */
export function QuizActions({
  question,
  phase,
  result,
  hint,
  checked,
  last,
  onNext,
}: {
  question: PlayableQuestion
  phase: QuizPhase
  /** The graded result, once shown. */
  result: AnswerResult | null
  hint: string | null
  /** Answered with Check rather than a tap. */
  checked: boolean
  /** The last question: Next says Finish. */
  last: boolean
  onNext: () => void
}) {
  if (result) {
    const right = result.isCorrect
    return (
      <div className="quiz-actions" aria-live="polite">
        <p
          className={
            right ? 'quiz-feedback quiz-feedback--right' : 'quiz-feedback quiz-feedback--wrong'
          }
        >
          {feedbackLine(question, result)}
        </p>
        {!right && result.explanation && <p className="quiz-why">{result.explanation}</p>}
        <button type="button" className="button button--primary" onClick={onNext} autoFocus>
          {last ? 'Finish' : 'Next question'}
        </button>
      </div>
    )
  }
  return (
    <div className="quiz-actions" aria-live="polite">
      {hint && <p className="quiz-hint">{hint}</p>}
      {checked && (
        <button type="submit" className="button button--primary" disabled={phase !== 'answering'}>
          {phase === 'checking' ? 'Checking…' : 'Check'}
        </button>
      )}
      {phase === 'checking' && !checked && <p className="quiz-hint">Checking…</p>}
    </div>
  )
}
