import { useCallback, useEffect, useRef } from 'react'
import { QuizActions } from '@/app/components/quiz/QuizActions'
import {
  ChoiceAnswer,
  MatchAnswer,
  OrderAnswer,
  TypedAnswer,
} from '@/app/components/quiz/QuizAnswerInputs'
import { QuizHeader } from '@/app/components/quiz/QuizHeader'
import { QuizPrompt } from '@/app/components/quiz/QuizPrompt'
import { useChoiceKeys } from '@/app/hooks/useChoiceKeys'
import { useQuizRound } from '@/app/hooks/useQuizRound'
import { useQuizTimer } from '@/app/hooks/useQuizTimer'
import { imageUrl } from '@/lib/images'
import { blankFill, isChecked, isTyped } from '@/lib/quizAnswer'
import type {
  AnswerResult,
  AnswerSubmission,
  GameResult,
  PlayableQuestionSet,
  ScoreUpdate,
} from '@/lib/types'

type QuizStageProps = {
  /** Holds the timer (how to play is open). */
  paused?: boolean
  questionSet: PlayableQuestionSet
  /** Seconds per question, or null for no timer. */
  timeLimitSeconds: number | null
  /** Grades an answer (and rejects if it can't be saved). */
  onAnswer: (answer: AnswerSubmission) => Promise<AnswerResult>
  onScoreChange?: (update: ScoreUpdate) => void
  onComplete?: (result: GameResult) => void
  /** A new question is on screen (for read-aloud). */
  onQuestionShown?: (question: { prompt: string; choices: string[] }) => void
  /** A question's clock started (students' plays tell the server). */
  onQuestionTimed?: (questionId: string, round: number) => void
}

/**
 * The Quiz game: one question card at a time, in plain HTML, so it can take every question
 * type. Choice questions answer on a tap (keys 1-4 too); pick-all, typed words and numbers
 * answer with Check. The server grades; this only shows the result.
 */
export function QuizStage({
  paused = false,
  questionSet,
  timeLimitSeconds,
  onAnswer,
  onScoreChange,
  onComplete,
  onQuestionShown,
  onQuestionTimed,
}: QuizStageProps) {
  const questions = questionSet.questions
  const shownAt = useRef(0) // set when each question appears
  const cardRef = useRef<HTMLDivElement>(null)
  const round = useQuizRound({
    questions,
    timeLimitSeconds,
    onAnswer,
    onScoreChange,
    onComplete,
    shownAt,
  })
  const { question, index, phase, submit, setSecondsLeft } = round
  const answering = phase === 'answering'
  const checked = isChecked(question)

  // A new question: reset the answer, restart the clock, and put focus on the first control.
  useEffect(() => {
    if (question) onQuestionShown?.({ prompt: question.prompt, choices: question.choices })
    // Once per question, not when the callback changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  useEffect(() => {
    shownAt.current = performance.now()
    if (question) onQuestionTimed?.(question.id, 0)
    cardRef.current
      ?.querySelector<HTMLElement>('input, select, .quiz-choice, .quiz-order button')
      ?.focus()
    // Once per question (the clock starts when it appears), not when the callback changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  // The clock doesn't count the time it was held: move the question's start along by that much.
  useEffect(() => {
    if (!paused) return
    const since = performance.now()
    return () => {
      shownAt.current += performance.now() - since
    }
  }, [paused])

  const timeUp = useCallback(() => submit({ choiceIndex: -1 }), [submit])
  useQuizTimer({
    limit: round.limit,
    answering: answering && !paused,
    shownAt,
    onTick: setSecondsLeft,
    onTimeUp: timeUp,
  })
  const choose = useCallback((choice: number) => submit({ choiceIndex: choice }), [submit])
  useChoiceKeys(question?.choices.length ?? 0, Boolean(question) && !checked && answering, choose)

  if (!question) return null

  // Shown only once graded (it is null while answering or checking).
  const result = phase === 'result' ? round.result : null

  return (
    <div className="quiz" ref={cardRef}>
      <QuizHeader
        questions={questions}
        marks={round.marks}
        index={index}
        slowed={round.slowed}
        limit={round.limit}
        showClock={timeLimitSeconds !== null && answering}
        secondsLeft={round.secondsLeft}
      />

      {question.image && (
        <img
          className="quiz-image"
          src={imageUrl(question.image)}
          alt={question.imageAlt ?? 'A picture for this question'}
        />
      )}
      <QuizPrompt text={question.prompt} fill={blankFill(question, result, round.typed)} />

      <form
        className="quiz-answer"
        onSubmit={(event) => {
          event.preventDefault()
          round.check()
        }}
      >
        {question.type === 'order' ? (
          <OrderAnswer order={round.order} answering={answering} onOrder={round.setOrder} />
        ) : question.type === 'match' ? (
          <MatchAnswer
            lefts={question.lefts ?? []}
            choices={question.choices}
            matches={round.matches}
            answering={answering}
            onMatches={round.setMatches}
          />
        ) : isTyped(question) ? (
          <TypedAnswer
            number={question.type === 'number'}
            typed={round.typed}
            answering={answering}
            done={result !== null}
            right={result?.isCorrect === true}
            onTyped={round.setTyped}
          />
        ) : (
          <ChoiceAnswer
            question={question}
            picks={round.picks}
            result={result}
            answering={answering}
            onTogglePick={round.togglePick}
            onChoose={choose}
          />
        )}

        <QuizActions
          question={question}
          phase={phase}
          result={result}
          hint={round.hint}
          checked={checked}
          last={index + 1 >= round.total}
          onNext={round.next}
        />
      </form>
    </div>
  )
}
