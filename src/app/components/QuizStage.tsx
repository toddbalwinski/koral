import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { isBigQuestion, SLOWMO_FACTOR } from '@/lib/scoring'
import type { FormEvent } from 'react'
import { playSound } from '@/games/sound'
import { parseNumber } from '@/lib/grading'
import { imageUrl } from '@/lib/images'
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
  /** A question's clock started (students' plays tell the server). */
  onQuestionTimed?: (questionId: string, round: number) => void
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

/** What a list question starts as: the shuffled items, or no matches picked yet. */
function startingList(question: PlayableQuestion | undefined): string[] {
  if (question?.type === 'order') return [...question.choices]
  if (question?.type === 'match') return (question.lefts ?? []).map(() => '')
  return []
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
  onQuestionTimed,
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
  // Right or wrong per answered question, for the progress bar.
  const [marks, setMarks] = useState<boolean[]>([])
  // Slow-mo (earned by a streak, decided by the server): this question has more time.
  const [slowed, setSlowed] = useState(false)
  const limit = timeLimitSeconds === null ? null : timeLimitSeconds * (slowed ? SLOWMO_FACTOR : 1)
  const [secondsLeft, setSecondsLeft] = useState(limit)
  const shownAt = useRef(0) // set when each question appears
  const cardRef = useRef<HTMLDivElement>(null)
  const question: PlayableQuestion | undefined = questions[index]
  const typedType = question?.type === 'text' || question?.type === 'number'
  const listType = question?.type === 'order' || question?.type === 'match'
  // Questions answered with Check rather than a tap.
  const checked = typedType || listType || question?.type === 'multi'
  // Put in order: the items as the student has arranged them. Matching: the pick for each left.
  const [order, setOrder] = useState<string[]>(() => startingList(questions[0]))
  const [matches, setMatches] = useState<string[]>(() => startingList(questions[0]))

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
    if (question) onQuestionTimed?.(question.id, 0)
    cardRef.current
      ?.querySelector<HTMLElement>('input, select, .quiz-choice, .quiz-order button')
      ?.focus()
    // Once per question (the clock starts when it appears), not when the callback changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  // The countdown, when the game has a timer. Time running out answers -1, like the arcade games.
  useEffect(() => {
    if (limit === null || phase !== 'answering') return
    const timer = window.setInterval(() => {
      const left = Math.max(0, limit - (performance.now() - shownAt.current) / 1000)
      setSecondsLeft(Math.ceil(left))
      if (left <= 0) {
        playSound('timeup')
        submit({ choiceIndex: -1 })
      }
    }, 250)
    return () => window.clearInterval(timer)
  }, [limit, phase, submit])

  // Keys 1-4 answer a one-choice question, like the arcade games.
  useEffect(() => {
    if (!question || checked || phase !== 'answering') return
    function onKey(event: KeyboardEvent) {
      const match = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)
      const choice = match ? Number(match[1]) - 1 : -1
      if (event.repeat || !question || choice < 0 || choice >= question.choices.length) return
      submit({ choiceIndex: choice })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [question, checked, phase, submit])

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

  function check(event: FormEvent) {
    event.preventDefault()
    if (!question) return
    if (question.type === 'multi') {
      if (picks.length === 0) return setHint('Pick at least one answer.')
      return submit({ choiceIndexes: picks })
    }
    if (question.type === 'order') return submit({ list: order })
    if (question.type === 'match') {
      if (matches.some((m) => !m)) return setHint('Match every item first.')
      return submit({ list: matches })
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
    typedType || listType
      ? (result?.correctText ?? null)
      : result?.correctIndex !== null && result?.correctIndex !== undefined
        ? question.choices[result.correctIndex]
        : null
  const fill = !done ? null : right ? answerText : shownAnswer

  function move(from: number, to: number) {
    const next = [...order]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    setOrder(next)
  }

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
      <ol className="quiz-progress" aria-hidden="true">
        {questions.map((q, i) => (
          <li
            key={q.id}
            className={
              i < marks.length
                ? marks[i]
                  ? 'quiz-progress-step quiz-progress-step--right'
                  : 'quiz-progress-step quiz-progress-step--wrong'
                : i === index
                  ? 'quiz-progress-step quiz-progress-step--now'
                  : 'quiz-progress-step'
            }
          />
        ))}
      </ol>
      <div className="quiz-top">
        <span className="num">
          Question {index + 1} of {total}
        </span>
        {isBigQuestion(index + 1) ? (
          <span className="quiz-big">Big question: double points</span>
        ) : (
          slowed && limit !== null && <span className="quiz-big">Slow-mo: more time</span>
        )}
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

      {question.image && (
        <img
          className="quiz-image"
          src={imageUrl(question.image)}
          alt={question.imageAlt ?? 'A picture for this question'}
        />
      )}
      <Prompt text={question.prompt} fill={fill} />

      <form className="quiz-answer" onSubmit={check}>
        {question.type === 'order' ? (
          <ol className="quiz-order" aria-label="Put these in order, first at the top">
            {order.map((item, i) => (
              <li key={item} className="quiz-order-item">
                <span className="quiz-key num" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="quiz-order-text">{item}</span>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => move(i, i - 1)}
                  disabled={i === 0 || phase !== 'answering'}
                  aria-label={`Move ${item} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() => move(i, i + 1)}
                  disabled={i === order.length - 1 || phase !== 'answering'}
                  aria-label={`Move ${item} down`}
                >
                  ↓
                </button>
              </li>
            ))}
          </ol>
        ) : question.type === 'match' ? (
          <div className="quiz-match">
            {(question.lefts ?? []).map((left, i) => (
              <label key={left} className="quiz-match-row">
                <span className="quiz-match-left">{left}</span>
                <select
                  value={matches[i] ?? ''}
                  onChange={(e) =>
                    setMatches(matches.map((m, j) => (j === i ? e.target.value : m)))
                  }
                  disabled={phase !== 'answering'}
                  aria-label={`Match for ${left}`}
                >
                  <option value="">Choose…</option>
                  {question.choices.map((choice) => (
                    <option key={choice} value={choice}>
                      {choice}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        ) : typedType ? (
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
              {checked && (
                <button
                  type="submit"
                  className="button button--primary"
                  disabled={phase !== 'answering'}
                >
                  {phase === 'checking' ? 'Checking…' : 'Check'}
                </button>
              )}
              {phase === 'checking' && !checked && <p className="quiz-hint">Checking…</p>}
            </>
          )}
        </div>
      </form>
    </div>
  )
}
