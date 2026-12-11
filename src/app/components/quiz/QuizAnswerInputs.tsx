import { choiceClass, moveItem } from '@/lib/quizAnswer'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

// One input per kind of answer in the Quiz game.

/** Put in order: the items as arranged, each with up and down. */
export function OrderAnswer({
  order,
  answering,
  onOrder,
}: {
  order: string[]
  answering: boolean
  onOrder: (order: string[]) => void
}) {
  return (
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
            onClick={() => onOrder(moveItem(order, i, i - 1))}
            disabled={i === 0 || !answering}
            aria-label={`Move ${item} up`}
          >
            ↑
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => onOrder(moveItem(order, i, i + 1))}
            disabled={i === order.length - 1 || !answering}
            aria-label={`Move ${item} down`}
          >
            ↓
          </button>
        </li>
      ))}
    </ol>
  )
}

/** Matching: a picker for what each left-hand item matches. */
export function MatchAnswer({
  lefts,
  choices,
  matches,
  answering,
  onMatches,
}: {
  lefts: readonly string[]
  choices: readonly string[]
  matches: string[]
  answering: boolean
  onMatches: (matches: string[]) => void
}) {
  return (
    <div className="quiz-match">
      {lefts.map((left, i) => (
        <label key={left} className="quiz-match-row">
          <span className="quiz-match-left">{left}</span>
          <select
            value={matches[i] ?? ''}
            onChange={(e) => onMatches(matches.map((m, j) => (j === i ? e.target.value : m)))}
            disabled={!answering}
            aria-label={`Match for ${left}`}
          >
            <option value="">Choose…</option>
            {choices.map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}

/** A typed word or number, marked right or wrong once graded. */
export function TypedAnswer({
  number,
  typed,
  answering,
  done,
  right,
  onTyped,
}: {
  number: boolean
  typed: string
  answering: boolean
  done: boolean
  right: boolean
  onTyped: (typed: string) => void
}) {
  return (
    <label className="field">
      <span>{number ? 'Your number' : 'Your answer'}</span>
      <input
        value={typed}
        onChange={(e) => onTyped(e.target.value)}
        inputMode={number ? 'decimal' : 'text'}
        autoComplete="off"
        spellCheck={false}
        maxLength={60}
        disabled={!answering}
        className={
          done
            ? right
              ? 'quiz-input quiz-input--right'
              : 'quiz-input quiz-input--wrong'
            : 'quiz-input'
        }
      />
    </label>
  )
}

/** Choice buttons: one tap answers, or for pick-all, each tap toggles. */
export function ChoiceAnswer({
  question,
  picks,
  result,
  answering,
  onTogglePick,
  onChoose,
}: {
  question: PlayableQuestion
  picks: readonly number[]
  /** The graded result, once shown. */
  result: AnswerResult | null
  answering: boolean
  onTogglePick: (choice: number) => void
  onChoose: (choice: number) => void
}) {
  return (
    <div
      className="quiz-choices"
      role="group"
      aria-label={question.type === 'multi' ? 'Pick all that apply' : 'Choices'}
    >
      {question.choices.map((choice, i) => (
        <button
          key={i}
          type="button"
          className={choiceClass(question, i, picks, result)}
          aria-pressed={question.type === 'multi' ? picks.includes(i) : undefined}
          disabled={!answering}
          onClick={() => (question.type === 'multi' ? onTogglePick(i) : onChoose(i))}
        >
          <span className="quiz-key num" aria-hidden="true">
            {i + 1}
          </span>
          {choice}
        </button>
      ))}
    </div>
  )
}
