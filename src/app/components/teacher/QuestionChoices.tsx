import type { KeyboardEvent, ReactNode } from 'react'
import { issueKey, LIMITS } from '@/lib/questionSet'
import type { DraftQuestion } from '@/lib/questionSetDraft'

const REMOVE = '✕' // taste-skill-ignore: a text glyph, not emoji

type QuestionChoicesProps = {
  question: DraftQuestion
  /** The question's place in the set (0-based), for error keys. */
  index: number
  /** How many rows it may have (rowLimits). */
  limits: { min: number; max: number }
  /** The radio group name for the right answer. */
  answerName: string
  /** The question type's one-line help. */
  note?: string
  choiceId: (question: DraftQuestion, choice: number) => string
  errorProps: (
    key: string,
  ) => { 'aria-invalid': true; 'aria-describedby': string } | { 'aria-invalid': false }
  fieldError: (key: string) => ReactNode
  onUpdate: (patch: Partial<DraftQuestion>) => void
  onRemoveChoice: (choice: number, focusId: string) => void
  onChoiceKey: (event: KeyboardEvent<HTMLInputElement>, choice: number) => void
  focusLater: (id: string) => void
}

/**
 * A question's answer rows in the builder: choices with the right one(s) marked, accepted typed
 * answers, items in order, or pairs, plus the button that adds a row.
 */
export function QuestionChoices({
  question,
  index,
  limits,
  answerName,
  note,
  choiceId,
  errorProps,
  fieldError,
  onUpdate,
  onRemoveChoice,
  onChoiceKey,
  focusLater,
}: QuestionChoicesProps) {
  const number = index + 1
  const typed = ['text', 'number', 'order', 'match'].includes(question.type)
  return (
    <>
      <div
        className="choice-list"
        role="group"
        aria-label={`${typed ? 'Answers' : 'Choices'} for question ${number}`}
      >
        {question.choices.map((choice, c) => {
          const choiceKey = issueKey.choice(index, c)
          const rowLabel =
            question.type === 'number'
              ? 'answer'
              : question.type === 'text'
                ? `accepted answer ${c + 1}`
                : question.type === 'order'
                  ? `item ${c + 1}`
                  : question.type === 'match'
                    ? `item ${c + 1}`
                    : `choice ${c + 1}`
          return (
            <div
              key={c}
              className={
                question.type === 'match'
                  ? 'choice-row choice-row--pair'
                  : typed
                    ? 'choice-row choice-row--plain'
                    : 'choice-row'
              }
            >
              {question.type === 'multi' ? (
                <input
                  type="checkbox"
                  checked={question.answerIndexes.includes(c)}
                  onChange={(e) =>
                    onUpdate({
                      answerIndexes: e.target.checked
                        ? [...question.answerIndexes, c]
                        : question.answerIndexes.filter((i) => i !== c),
                    })
                  }
                  aria-label={`Choice ${c + 1} is a right answer`}
                  {...errorProps(issueKey.question(index, 'answer'))}
                />
              ) : (
                !typed && (
                  <input
                    type="radio"
                    name={answerName}
                    checked={question.answerIndex === c}
                    onChange={() => onUpdate({ answerIndex: c })}
                    aria-label={`Choice ${c + 1} is the correct answer`}
                    {...errorProps(issueKey.question(index, 'answer'))}
                  />
                )
              )}
              <input
                id={choiceId(question, c)}
                className="choice-input"
                value={choice}
                onChange={(e) =>
                  onUpdate({
                    choices: question.choices.map((v, i) => (i === c ? e.target.value : v)),
                  })
                }
                onKeyDown={(e) => onChoiceKey(e, c)}
                placeholder={
                  question.type === 'number'
                    ? 'The answer, e.g. 12, 0.5 or 3/4'
                    : question.type === 'text'
                      ? `Accepted answer ${c + 1}`
                      : question.type === 'order'
                        ? c === 0
                          ? 'First item'
                          : `Item ${c + 1}`
                        : question.type === 'match'
                          ? `Item ${c + 1}, e.g. cat`
                          : `Choice ${c + 1}`
                }
                inputMode={question.type === 'number' ? 'decimal' : undefined}
                aria-label={`Question ${number}, ${rowLabel}`}
                maxLength={question.type === 'number' ? LIMITS.number : LIMITS.choice}
                {...errorProps(choiceKey)}
              />
              {question.type === 'match' && (
                <input
                  className="choice-input"
                  value={question.matches[c] ?? ''}
                  onChange={(e) =>
                    onUpdate({
                      matches: question.choices.map((_, i) =>
                        i === c ? e.target.value : (question.matches[i] ?? ''),
                      ),
                    })
                  }
                  placeholder="Matches with, e.g. kitten"
                  aria-label={`Question ${number}, what item ${c + 1} matches with`}
                  maxLength={LIMITS.choice}
                />
              )}
              {question.choices.length > limits.min && (
                <button
                  type="button"
                  className="button button--ghost button--small"
                  onClick={() =>
                    onRemoveChoice(c, choiceId(question, Math.min(c, question.choices.length - 2)))
                  }
                  aria-label={`Remove ${rowLabel}`}
                >
                  {REMOVE}
                </button>
              )}
              {fieldError(choiceKey)}
            </div>
          )
        })}
        {fieldError(issueKey.question(index, 'choices'))}
        {fieldError(issueKey.question(index, 'answer'))}
      </div>
      <div className="button-row">
        {question.choices.length < limits.max && (
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              onUpdate({ choices: [...question.choices, ''] })
              focusLater(choiceId(question, question.choices.length))
            }}
          >
            {question.type === 'text' ? '+ Add another answer' : '+ Add choice'}
          </button>
        )}
        <span className="muted question-card-note">{note}</span>
      </div>
    </>
  )
}
