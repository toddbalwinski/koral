import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { isTrueFalse, issueKey, LIMITS } from '@/lib/questionSet'
import { QuestionBankPicker } from '@/app/components/teacher/QuestionBankPicker'
import {
  addBankQuestions,
  emptyQuestion,
  emptyTrueFalseQuestion,
  toTrueFalse,
} from '@/lib/questionSetDraft'
import type { DraftQuestion, QuestionSetDraft } from '@/lib/questionSetDraft'
import type { GradeLevel } from '@/lib/types'

function withoutChoice(question: DraftQuestion, choice: number): DraftQuestion {
  const answer = question.answerIndex
  return {
    ...question,
    choices: question.choices.filter((_, c) => c !== choice),
    answerIndex:
      answer === null || answer === choice ? null : answer > choice ? answer - 1 : answer,
  }
}

type QuestionSetEditorProps = {
  draft: QuestionSetDraft
  onChange: (draft: QuestionSetDraft) => void
  /** Problems to show next to their fields, keyed by issueKey. Empty until the first save attempt. */
  errors: ReadonlyMap<string, string>
  /** Bump after a failed save to move focus to the first field with a problem. */
  focusErrorsSignal: number
}

/**
 * Multiple-choice question editor, built for typing a worksheet in quickly:
 * Enter in a question moves to its first choice; Enter in a choice moves to the
 * next one, adds one (up to 4), or, on an empty or 4th choice, moves to the next
 * question, adding it if needed. Backspace in an empty extra choice removes it.
 */
export function QuestionSetEditor({
  draft,
  onChange,
  errors,
  focusErrorsSignal,
}: QuestionSetEditorProps) {
  const uid = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  // Element to focus after the next render (it may not exist yet when we ask).
  const pendingFocus = useRef<string | null>(null)
  const [bankOpen, setBankOpen] = useState(false)

  const ids = {
    title: `${uid}-title`,
    grade: `${uid}-grade`,
    addQuestion: `${uid}-add`,
    prompt: (q: DraftQuestion) => `${uid}-${q.key}-prompt`,
    choice: (q: DraftQuestion, c: number) => `${uid}-${q.key}-choice-${c}`,
    up: (q: DraftQuestion) => `${uid}-${q.key}-up`,
    down: (q: DraftQuestion) => `${uid}-${q.key}-down`,
    error: (key: string) => `${uid}-error-${key}`,
  }

  useEffect(() => {
    if (!pendingFocus.current) return
    const element = document.getElementById(pendingFocus.current)
    pendingFocus.current = null
    element?.focus()
  })

  useEffect(() => {
    if (focusErrorsSignal === 0) return
    rootRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusErrorsSignal])

  function focusLater(id: string) {
    pendingFocus.current = id
  }

  function setQuestions(questions: DraftQuestion[]) {
    onChange({ ...draft, questions })
  }

  function updateQuestion(index: number, patch: Partial<DraftQuestion>) {
    setQuestions(draft.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)))
  }

  function addQuestion(trueFalse = false) {
    const question = trueFalse ? emptyTrueFalseQuestion() : emptyQuestion()
    setQuestions([...draft.questions, question])
    focusLater(ids.prompt(question))
  }

  function removeQuestion(index: number) {
    const remaining = draft.questions.filter((_, i) => i !== index)
    const neighbour = remaining[index] ?? remaining[index - 1]
    setQuestions(remaining)
    focusLater(neighbour ? ids.prompt(neighbour) : ids.addQuestion)
  }

  function moveQuestion(index: number, delta: -1 | 1) {
    const target = index + delta
    const questions = [...draft.questions]
    const [moved] = questions.splice(index, 1)
    questions.splice(target, 0, moved)
    setQuestions(questions)
    // Keep focus on the button that was pressed, unless it just became disabled.
    const atEdge = target === 0 || target === questions.length - 1
    focusLater(
      delta === -1
        ? atEdge
          ? ids.down(moved)
          : ids.up(moved)
        : atEdge
          ? ids.up(moved)
          : ids.down(moved),
    )
  }

  function removeChoice(index: number, choice: number, focusId: string) {
    updateQuestion(index, withoutChoice(draft.questions[index], choice))
    focusLater(focusId)
  }

  function handlePromptKey(event: KeyboardEvent<HTMLInputElement>, question: DraftQuestion) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    document.getElementById(ids.choice(question, 0))?.focus()
  }

  function handleChoiceKey(
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
    question: DraftQuestion,
    choice: number,
  ) {
    const value = question.choices[choice]
    const isLast = choice === question.choices.length - 1
    const canRemove = question.choices.length > LIMITS.minChoices

    if (event.key === 'Backspace' && value === '' && canRemove) {
      event.preventDefault()
      removeChoice(index, choice, ids.choice(question, Math.max(0, choice - 1)))
      return
    }
    if (event.key !== 'Enter') return
    event.preventDefault()

    if (!isLast) {
      document.getElementById(ids.choice(question, choice + 1))?.focus()
    } else if (value.trim() === '' || question.choices.length >= LIMITS.maxChoices) {
      // An empty last choice means "I'm done with this question": drop it and move on.
      const questions = [...draft.questions]
      if (value.trim() === '' && canRemove) questions[index] = withoutChoice(question, choice)
      const next = questions[index + 1] ?? emptyQuestion()
      if (!questions[index + 1]) questions.push(next)
      setQuestions(questions)
      focusLater(ids.prompt(next))
    } else {
      updateQuestion(index, { choices: [...question.choices, ''] })
      focusLater(ids.choice(question, choice + 1))
    }
  }

  function errorProps(key: string) {
    const message = errors.get(key)
    return message
      ? { 'aria-invalid': true as const, 'aria-describedby': ids.error(key) }
      : { 'aria-invalid': false as const }
  }

  function fieldError(key: string) {
    const message = errors.get(key)
    if (!message) return null
    return (
      <p id={ids.error(key)} className="field-error">
        {message}
      </p>
    )
  }

  return (
    <div className="question-editor" ref={rootRef}>
      <div className="question-editor-meta">
        <label className="field" htmlFor={ids.title}>
          <span>Question set title</span>
          <input
            id={ids.title}
            value={draft.title}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              const first = draft.questions[0]
              if (first) document.getElementById(ids.prompt(first))?.focus()
            }}
            placeholder="e.g. Fractions review"
            maxLength={LIMITS.title}
            {...errorProps(issueKey.title)}
          />
          {fieldError(issueKey.title)}
        </label>
        <label className="field" htmlFor={ids.grade}>
          <span>Grade</span>
          <select
            id={ids.grade}
            value={draft.gradeLevel}
            onChange={(e) =>
              onChange({ ...draft, gradeLevel: Number(e.target.value) as GradeLevel })
            }
            {...errorProps(issueKey.gradeLevel)}
          >
            <option value={3}>Grade 3</option>
            <option value={4}>Grade 4</option>
            <option value={5}>Grade 5</option>
          </select>
          {fieldError(issueKey.gradeLevel)}
        </label>
      </div>

      <p className="muted question-editor-hint">
        Tip: press <kbd>Enter</kbd> to jump to the next box. Press <kbd>Enter</kbd> on an empty
        choice to start the next question.
      </p>

      <ol className="question-list">
        {draft.questions.map((question, index) => {
          const number = index + 1
          const answerName = `${uid}-${question.key}-answer`
          return (
            <li key={question.key} className="question-card">
              <fieldset>
                <legend className="question-card-head">
                  <span>Question {number}</span>
                </legend>
                <div className="question-card-tools button-row">
                  <button
                    id={ids.up(question)}
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => moveQuestion(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move question ${number} up`}
                  >
                    ↑
                  </button>
                  <button
                    id={ids.down(question)}
                    type="button"
                    className="button button--ghost button--small"
                    onClick={() => moveQuestion(index, 1)}
                    disabled={index === draft.questions.length - 1}
                    aria-label={`Move question ${number} down`}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="button button--danger button--small"
                    onClick={() => removeQuestion(index)}
                    disabled={draft.questions.length === 1}
                    aria-label={`Remove question ${number}`}
                  >
                    Remove
                  </button>
                </div>

                <label className="field" htmlFor={ids.prompt(question)}>
                  <span className="visually-hidden">Question {number}</span>
                  <input
                    id={ids.prompt(question)}
                    value={question.prompt}
                    onChange={(e) => updateQuestion(index, { prompt: e.target.value })}
                    onKeyDown={(e) => handlePromptKey(e, question)}
                    placeholder="Type the question, e.g. 7 × 8 = ?"
                    maxLength={LIMITS.prompt}
                    {...errorProps(issueKey.question(index, 'prompt'))}
                  />
                  {fieldError(issueKey.question(index, 'prompt'))}
                  {fieldError(issueKey.question(index, 'id'))}
                </label>

                <div
                  className="choice-list"
                  role="group"
                  aria-label={`Choices for question ${number}`}
                >
                  {question.choices.map((choice, c) => {
                    const choiceKey = issueKey.choice(index, c)
                    return (
                      <div key={c} className="choice-row">
                        <input
                          type="radio"
                          name={answerName}
                          checked={question.answerIndex === c}
                          onChange={() => updateQuestion(index, { answerIndex: c })}
                          aria-label={`Choice ${c + 1} is the correct answer`}
                          {...errorProps(issueKey.question(index, 'answer'))}
                        />
                        <input
                          id={ids.choice(question, c)}
                          className="choice-input"
                          value={choice}
                          onChange={(e) =>
                            updateQuestion(index, {
                              choices: question.choices.map((v, i) =>
                                i === c ? e.target.value : v,
                              ),
                            })
                          }
                          onKeyDown={(e) => handleChoiceKey(e, index, question, c)}
                          placeholder={`Choice ${c + 1}`}
                          aria-label={`Question ${number}, choice ${c + 1}`}
                          maxLength={LIMITS.choice}
                          {...errorProps(choiceKey)}
                        />
                        {question.choices.length > LIMITS.minChoices && (
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            onClick={() =>
                              removeChoice(
                                index,
                                c,
                                ids.choice(question, Math.min(c, question.choices.length - 2)),
                              )
                            }
                            aria-label={`Remove choice ${c + 1}`}
                          >
                            ✕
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
                  {question.choices.length < LIMITS.maxChoices && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => {
                        updateQuestion(index, { choices: [...question.choices, ''] })
                        focusLater(ids.choice(question, question.choices.length))
                      }}
                    >
                      + Add choice
                    </button>
                  )}
                  {!isTrueFalse(question.choices) && (
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => updateQuestion(index, toTrueFalse(question))}
                    >
                      Make true/false
                    </button>
                  )}
                  <span className="muted question-card-note">
                    Pick the circle next to the correct answer.
                  </span>
                </div>
              </fieldset>
            </li>
          )
        })}
      </ol>
      {fieldError(issueKey.questions)}

      <div className="button-row">
        <button
          id={ids.addQuestion}
          type="button"
          className="button button--secondary"
          onClick={() => addQuestion()}
        >
          + Add question
        </button>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => addQuestion(true)}
        >
          + Add true/false
        </button>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => setBankOpen(true)}
          aria-expanded={bankOpen}
        >
          📚 Add from question bank
        </button>
        <span className="muted">
          {draft.questions.length} {draft.questions.length === 1 ? 'question' : 'questions'}
        </span>
      </div>
      {bankOpen && (
        <QuestionBankPicker
          initialGrade={draft.gradeLevel}
          onClose={() => setBankOpen(false)}
          onAdd={(questions) => onChange(addBankQuestions(draft, questions))}
        />
      )}
    </div>
  )
}
