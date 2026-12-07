import { useEffect, useRef, useState } from 'react'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import type { GameEventMap } from '@/games/EventBus'
import type { AnswerResult } from '@/lib/types'

type Shown = NonNullable<GameEventMap['typed-question']>

/**
 * The answer box an arcade game asks a typed question (a word or a number) in: shown over the
 * canvas while the scene waits. The scene times and grades it like a tap (QuestionScene).
 */
export function TypedAnswerPanel() {
  const [question, setQuestion] = useState<Shown | null>(null)
  const [text, setText] = useState('')
  const [checking, setChecking] = useState(false)
  const [failed, setFailed] = useState(false)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const shownId = useRef<string | null>(null)

  useEffect(() => {
    const offShown = onGameEvent('typed-question', (shown) => {
      shownId.current = shown?.questionId ?? null
      setQuestion(shown)
      setText('')
      setChecking(false)
      setFailed(false)
      setResult(null)
    })
    const offResult = onGameEvent('answer-result', (graded) => {
      if (graded.questionId === shownId.current) setResult(graded)
    })
    const offFailed = onGameEvent('answer-failed', () => {
      setChecking(false)
      setFailed(true)
    })
    return () => {
      offShown()
      offResult()
      offFailed()
    }
  }, [])

  if (!question) return null
  const number = question.type === 'number'
  const done = result !== null
  const right = result?.isCorrect === true

  return (
    <div className="typed-panel">
      <form
        className="quiz"
        onSubmit={(event) => {
          event.preventDefault()
          if (!text.trim() || checking || done) return
          setChecking(true)
          setFailed(false)
          emitGameEvent('typed-answer', { text: text.trim() })
        }}
      >
        <h2 className="quiz-prompt">{question.prompt}</h2>
        <label className="field">
          <span>{number ? 'Your number' : 'Your answer'}</span>
          <input
            // A new input per question, so it takes focus each time.
            key={question.questionId}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            inputMode={number ? 'decimal' : 'text'}
            autoComplete="off"
            spellCheck={false}
            maxLength={60}
            disabled={checking || done}
            className={
              done
                ? right
                  ? 'quiz-input quiz-input--right'
                  : 'quiz-input quiz-input--wrong'
                : 'quiz-input'
            }
          />
        </label>
        <div className="quiz-actions" aria-live="polite">
          {done ? (
            <p
              className={
                right ? 'quiz-feedback quiz-feedback--right' : 'quiz-feedback quiz-feedback--wrong'
              }
            >
              {right ? 'Right!' : result.chosenIndex === -1 ? "Time's up." : 'Not quite.'}
              {!right && result.correctText ? ` The answer is ${result.correctText}.` : ''}
            </p>
          ) : (
            <>
              {failed && (
                <p className="quiz-hint">That didn&apos;t go through. Press Check again.</p>
              )}
              <button
                type="submit"
                className="button button--primary"
                disabled={checking || !text.trim()}
              >
                {checking ? 'Checking…' : 'Check'}
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  )
}
