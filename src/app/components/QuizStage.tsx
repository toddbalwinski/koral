import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { playSound } from '@/games/sound'
import { parseNumber } from '@/lib/grading'
import { BLANK } from '@/lib/questionSet'
import type {
  AnswerResult,
  AnswerSubmission,
  GameResult,
  PlayableQuestion,
  PlayableQuestionSet,
  ScoreUpdate,
} from '@/lib/types'

type QuizStageProps = {
  questionSet: PlayableQuestionSet
  /** Seconds per question, or null for no timer. */
  timeLimitSeconds: number | null
  /** Grades an answer (and rejects if it can't be saved). */
  onAnswer: (answer: AnswerSubmission) => Promise<AnswerResult>
  onScoreChange?: (update: ScoreUpdate) => void
  onComplete?: (result: GameResult) => void
  /** A new question is on screen (for read-aloud). */
  onQuestionShown?: (question: { prompt: string; choices: string[] }) => void
}

type Phase = 'answering' | 'checking' | 'result'

/** The prompt, with each ___ drawn as a blank, filled in once there is an answer to show. */
function Prompt({ text, fill }: { text: string; fill: string | null }) {
  const parts = text.split(BLANK)
  return (
    <h2 className="quiz-prompt">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 && (
            <span className={fill ? 'quiz-blank quiz-blank--filled' : 'quiz-blank'}>
              {fill ?? <span className="visually-hidden">blank</span>}
            </span>
          )}
        </Fragment>
      ))}
    </h2>
  )
}

/**
 * The Quiz game: one question card at a time, in plain HTML, so it can take every question
 * type. Choice questions answer on a tap (keys 1-4 too); pick-all, typed words and numbers
 * answer with Check. The server grades; this only shows the result.
 */
export function QuizStage({
  questionSet,
  timeLimitSeconds,
  onAnswer,
  onScoreChange,
  onComplete,
  onQuestionShown,
}: QuizStageProps) {
  const questions = questionSet.questions
  const total = questions.length
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>('answering')
  const [picks, setPicks] = useState<number[]>([])
  const [typed, setTyped] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [score, setScore] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(timeLimitSeconds)
  const shownAt = useRef(0) // set when each question appears
  const cardRef = useRef<HTMLDivElement>(null)
  const question: PlayableQuestion | undefined = questions[index]
  const typedType = question?.type === 'text' || question?.type === 'number'

  const submit = useCallback(
    (answer: Omit<AnswerSubmission, 'questionId' | 'elapsedMs'>) => {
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
    [question, phase, onAnswer, score, index, total, onScoreChange],
  )

  // A new question: reset the answer, restart the clock, and put focus on the first control.
  useEffect(() => {
    if (question) onQuestionShown?.({ prompt: question.prompt, choices: question.choices })
    // Once per question, not when the callback changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  useEffect(() => {
    shownAt.current = performance.now()
    cardRef.current?.querySelector<HTMLElement>('input, .quiz-choice')?.focus()
  }, [index])

  // The countdown, when the game has a timer. Time running out answers -1, like the arcade games.
  useEffect(() => {
    if (timeLimitSeconds === null || phase !== 'answering') return
    const timer = window.setInterval(() => {
      const left = Math.max(0, timeLimitSeconds - (performance.now() - shownAt.current) / 1000)
      setSecondsLeft(Math.ceil(left))
      if (left <= 0) {
        playSound('timeup')
        submit({ choiceIndex: -1 })
      }
    }, 250)
    return () => window.clearInterval(timer)
  }, [timeLimitSeconds, phase, submit])

  // Keys 1-4 answer a one-choice question, like the arcade games.
  useEffect(() => {
    if (!question || typedType || question.type === 'multi' || phase !== 'answering') return
    function onKey(event: KeyboardEvent) {
      const match = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)
      const choice = match ? Number(match[1]) - 1 : -1
      if (event.repeat || !question || choice < 0 || choice >= question.choices.length) return
      submit({ choiceIndex: choice })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [question, typedType, phase, submit])

  function next() {
    if (index + 1 >= total) {
      playSound('finish')
      onComplete?.({ score, total })
      return
    }
    setIndex(index + 1)
    setPhase('answering')
    setPicks([])
    setTyped('')
    setHint(null)
    setResult(null)
    setSecondsLeft(timeLimitSeconds)
  }

  function check(event: FormEvent) {
    event.preventDefault()
    if (!question) return
    if (question.type === 'multi') {
      if (picks.length === 0) return setHint('Pick at least one answer.')
      return submit({ choiceIndexes: picks })
    }
    if (!typed.trim()) return setHint('Type your answer first.')
    if (question.type === 'number' && !parseNumber(typed)) {
      return setHint('Type a number, like 12, 0.5 or 3/4.')
    }
    submit({ text: typed })
  }

  if (!question) return null

  const done = phase === 'result' && result !== null
  const right = done && result.isCorrect
  // What fills the blank once answered: the student's answer if right, else the right one if shown.
  const answerText =
    question.type === 'text' || question.type === 'number'
      ? typed.trim()
      : result?.chosenIndex !== null && result?.chosenIndex !== undefined
        ? question.choices[result.chosenIndex]
        : null
  const shownAnswer =
    question.type === 'text' || question.type === 'number'
      ? (result?.correctText ?? null)
      : result?.correctIndex !== null && result?.correctIndex !== undefined
        ? question.choices[result.correctIndex]
        : null
  const fill = !done ? null : right ? answerText : shownAnswer

  function choiceClass(i: number) {
    const multi = question!.type === 'multi'
    const chosen = multi ? picks.includes(i) : result?.chosenIndex === i
    let mark: string | false = false
    if (done) {
      const known = multi ? result.correctIndexes : result.correctIndex
      const correct = multi ? (result.correctIndexes ?? []).includes(i) : result.correctIndex === i
      // With answers shown, mark the right ones and any wrong picks; hidden, only the pick.
      if (known !== null && known !== undefined) {
        mark = correct ? 'quiz-choice--right' : chosen && 'quiz-choice--wrong'
      } else if (chosen) {
        mark = right ? 'quiz-choice--right' : 'quiz-choice--wrong'
      }
    }
    return ['quiz-choice', chosen && 'quiz-choice--picked', mark].filter(Boolean).join(' ')
  }

  return (
    <div className="quiz" ref={cardRef}>
      <div className="quiz-top">
        <span className="num">
          Question {index + 1} of {total}
        </span>
        {timeLimitSeconds !== null && phase === 'answering' && (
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

      <Prompt text={question.prompt} fill={fill} />

      <form className="quiz-answer" onSubmit={check}>
        {typedType ? (
          <label className="field">
            <span>{question.type === 'number' ? 'Your number' : 'Your answer'}</span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              inputMode={question.type === 'number' ? 'decimal' : 'text'}
              autoComplete="off"
              spellCheck={false}
              maxLength={60}
              disabled={phase !== 'answering'}
              className={
                done
                  ? right
                    ? 'quiz-input quiz-input--right'
                    : 'quiz-input quiz-input--wrong'
                  : 'quiz-input'
              }
            />
          </label>
        ) : (
          <div
            className="quiz-choices"
            role="group"
            aria-label={question.type === 'multi' ? 'Pick all that apply' : 'Choices'}
          >
            {question.choices.map((choice, i) => (
              <button
                key={i}
                type="button"
                className={choiceClass(i)}
                aria-pressed={question.type === 'multi' ? picks.includes(i) : undefined}
                disabled={phase !== 'answering'}
                onClick={() =>
                  question.type === 'multi'
                    ? setPicks(picks.includes(i) ? picks.filter((p) => p !== i) : [...picks, i])
                    : submit({ choiceIndex: i })
                }
              >
                <span className="quiz-key num" aria-hidden="true">
                  {i + 1}
                </span>
                {choice}
              </button>
            ))}
          </div>
        )}

        <div className="quiz-actions" aria-live="polite">
          {done ? (
            <>
              <p
                className={
                  right
                    ? 'quiz-feedback quiz-feedback--right'
                    : 'quiz-feedback quiz-feedback--wrong'
                }
              >
                {right ? 'Right!' : result.chosenIndex === -1 ? "Time's up." : 'Not quite.'}
                {!right && question.type === 'multi' && result.correctIndexes
                  ? ` The right answers are highlighted.`
                  : !right && shownAnswer
                    ? ` The answer is ${shownAnswer}.`
                    : ''}
              </p>
              {!right && result.explanation && <p className="quiz-why">{result.explanation}</p>}
              <button type="button" className="button button--primary" onClick={next} autoFocus>
                {index + 1 >= total ? 'Finish' : 'Next question'}
              </button>
            </>
          ) : (
            <>
              {hint && <p className="quiz-hint">{hint}</p>}
              {(typedType || question.type === 'multi') && (
                <button
                  type="submit"
                  className="button button--primary"
                  disabled={phase !== 'answering'}
                >
                  {phase === 'checking' ? 'Checking…' : 'Check'}
                </button>
              )}
              {phase === 'checking' && !(typedType || question.type === 'multi') && (
                <p className="quiz-hint">Checking…</p>
              )}
            </>
          )}
        </div>
      </form>
    </div>
  )
}
