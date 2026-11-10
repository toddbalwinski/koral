import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { QuestionBankPicker } from '@/app/components/teacher/QuestionBankPicker'
import { isTrueFalse, issueKey, LIMITS } from '@/lib/questionSet'
import {
  addBankQuestions,
  emptyQuestion,
  emptyTrueFalseQuestion,
  questionNeeds,
  questionsWithIssues,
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

type QuestionBuilderProps = {
  /** Shown in the top bar: "Edit questions", "Write questions". */
  heading: string
  /** One line under the title, e.g. what saving affects. */
  note?: ReactNode
  draft: QuestionSetDraft
  onChange: (draft: QuestionSetDraft) => void
  /** Problems to show next to their fields, keyed by issueKey. Empty until the first save attempt. */
  errors: ReadonlyMap<string, string>
  /** Bump after a failed save to open and focus the first field with a problem. */
  focusErrorsSignal: number
  primaryLabel: string
  onPrimary: () => void
  pending?: boolean
  /** A save error from the server, shown in the top bar. */
  error?: string | null
  /** Back, or Escape. The parent decides whether unsaved work needs a confirm. */
  onClose: () => void
}

/**
 * Full-screen question set builder: the questions listed in a sidebar to jump between, and
 * one card per question that folds away. Picking a question in the sidebar opens it and folds
 * the rest. Built for typing a worksheet in quickly: Enter in a question moves to its first
 * choice; Enter in a choice moves to the next one, adds one (up to 4), or, on an empty or 4th
 * choice, opens the next question, adding it if needed. Backspace in an empty extra choice
 * removes it.
 */
export function QuestionBuilder({
  heading,
  note,
  draft,
  onChange,
  errors,
  focusErrorsSignal,
  primaryLabel,
  onPrimary,
  pending = false,
  error = null,
  onClose,
}: QuestionBuilderProps) {
  const uid = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  // Element to focus (and card to scroll to) after the next render; it may not exist yet.
  const pendingFocus = useRef<{ id: string; card?: string } | null>(null)
  const [bankOpen, setBankOpen] = useState(false)
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(draft.questions[0] ? [draft.questions[0].key] : []),
  )
  const [current, setCurrent] = useState<string | null>(draft.questions[0]?.key ?? null)

  const ids = {
    title: `${uid}-title`,
    grade: `${uid}-grade`,
    addQuestion: `${uid}-add`,
    card: (q: DraftQuestion) => `${uid}-${q.key}-card`,
    body: (q: DraftQuestion) => `${uid}-${q.key}-body`,
    label: (q: DraftQuestion) => `${uid}-${q.key}-label`,
    prompt: (q: DraftQuestion) => `${uid}-${q.key}-prompt`,
    choice: (q: DraftQuestion, c: number) => `${uid}-${q.key}-choice-${c}`,
    up: (q: DraftQuestion) => `${uid}-${q.key}-up`,
    down: (q: DraftQuestion) => `${uid}-${q.key}-down`,
    error: (key: string) => `${uid}-error-${key}`,
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    // A new set starts at its title; an existing one leaves focus on the bar.
    if (!draft.title) document.getElementById(ids.title)?.focus()
    // Only when the builder opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!pendingFocus.current) return
    const { id, card } = pendingFocus.current
    pendingFocus.current = null
    if (card) document.getElementById(card)?.scrollIntoView({ block: 'start' })
    document.getElementById(id)?.focus({ preventScroll: Boolean(card) })
  })

  // After a failed save, open every question with a problem (during render, so the cards are
  // there when the effect below focuses the first problem).
  const [seenSignal, setSeenSignal] = useState(0)
  if (focusErrorsSignal !== seenSignal) {
    setSeenSignal(focusErrorsSignal)
    const bad = questionsWithIssues(errors.keys())
    setOpen(new Set([...open, ...draft.questions.filter((_, i) => bad.has(i)).map((q) => q.key)]))
  }
  useEffect(() => {
    if (focusErrorsSignal === 0) return
    mainRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusErrorsSignal])

  const problemQuestions = questionsWithIssues(errors.keys())
  const allOpen = draft.questions.every((q) => open.has(q.key))

  function focusLater(id: string, card?: string) {
    pendingFocus.current = { id, card }
  }

  /** Opens one question, folds the rest, and moves to its question box. */
  function select(question: DraftQuestion) {
    setOpen(new Set([question.key]))
    setCurrent(question.key)
    focusLater(ids.prompt(question), ids.card(question))
  }

  function toggle(question: DraftQuestion) {
    const next = new Set(open)
    if (next.has(question.key)) next.delete(question.key)
    else next.add(question.key)
    setOpen(next)
    setCurrent(question.key)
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
    select(question)
  }

  function removeQuestion(index: number) {
    const remaining = draft.questions.filter((_, i) => i !== index)
    const neighbour = remaining[index] ?? remaining[index - 1]
    setQuestions(remaining)
    if (neighbour) select(neighbour)
    else focusLater(ids.addQuestion)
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
      select(next)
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

  const count = draft.questions.length
  const ready = draft.questions.filter((q) => questionNeeds(q) === null).length

  return (
    <dialog
      ref={dialogRef}
      className="builder"
      aria-labelledby={`${uid}-heading`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <header className="builder-bar">
        <button type="button" className="button button--ghost button--small" onClick={onClose}>
          Back
        </button>
        <h2 id={`${uid}-heading`} className="builder-heading">
          {heading}
        </h2>
        <span className="builder-count num">
          {ready} of {count} ready
        </span>
        <button
          type="button"
          className="button button--primary builder-primary"
          onClick={onPrimary}
          disabled={pending}
        >
          {primaryLabel}
        </button>
      </header>
      {(error || errors.size > 0) && (
        <p className="builder-alert form-error" role="alert">
          {error ??
            (problemQuestions.size > 0
              ? `Fix the ${problemQuestions.size === 1 ? 'question' : `${problemQuestions.size} questions`} marked in the list.`
              : 'Fix the highlighted problem to save.')}
        </p>
      )}

      <div className="builder-body">
        <nav className="builder-nav" aria-label="Questions">
          <div className="builder-nav-head">
            <span className="builder-nav-title">
              Questions <span className="muted num">{count}</span>
            </span>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                setOpen(allOpen ? new Set() : new Set(draft.questions.map((q) => q.key)))
              }
            >
              {allOpen ? 'Collapse all' : 'Expand all'}
            </button>
          </div>
          <ol className="builder-toc">
            {draft.questions.map((q, i) => {
              const problem = problemQuestions.has(i)
              const needs = questionNeeds(q)
              return (
                <li key={q.key}>
                  <button
                    type="button"
                    className={
                      problem
                        ? 'builder-toc-item builder-toc-item--bad'
                        : needs
                          ? 'builder-toc-item builder-toc-item--needs'
                          : 'builder-toc-item'
                    }
                    aria-current={current === q.key ? 'true' : undefined}
                    onClick={() => select(q)}
                  >
                    <span className="builder-toc-num num">{i + 1}</span>
                    <span className="builder-toc-text">
                      <span className="builder-toc-prompt">
                        {q.prompt.trim() || 'Untitled question'}
                      </span>
                      {(problem || needs) && (
                        <span
                          className={
                            problem ? 'builder-toc-need builder-toc-need--bad' : 'builder-toc-need'
                          }
                        >
                          {problem ? 'Fix this question' : needs}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="builder-nav-add">
            <button
              id={ids.addQuestion}
              type="button"
              className="button button--secondary button--small"
              onClick={() => addQuestion()}
            >
              + Question
            </button>
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => addQuestion(true)}
            >
              + True/false
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setBankOpen(true)}
              aria-expanded={bankOpen}
            >
              From the question bank
            </button>
          </div>
        </nav>

        <div className="builder-main" ref={mainRef}>
          <div className="builder-sheet">
            <div className="builder-meta">
              <label className="field builder-title" htmlFor={ids.title}>
                <span>Question set title</span>
                <input
                  id={ids.title}
                  value={draft.title}
                  onChange={(e) => onChange({ ...draft, title: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return
                    e.preventDefault()
                    const first = draft.questions[0]
                    if (first) select(first)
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
            {note && <p className="muted builder-note">{note}</p>}
            <p className="muted question-editor-hint">
              Press <kbd>Enter</kbd> to jump to the next box. <kbd>Enter</kbd> on an empty choice
              opens the next question.
            </p>

            {bankOpen && (
              <QuestionBankPicker
                initialGrade={draft.gradeLevel}
                onClose={() => setBankOpen(false)}
                onAdd={(questions) => onChange(addBankQuestions(draft, questions))}
              />
            )}

            <ol className="question-list">
              {draft.questions.map((question, index) => {
                const number = index + 1
                const isOpen = open.has(question.key)
                const answerName = `${uid}-${question.key}-answer`
                const needs = questionNeeds(question)
                const answer =
                  question.answerIndex !== null
                    ? question.choices[question.answerIndex]?.trim()
                    : ''
                return (
                  <li
                    key={question.key}
                    id={ids.card(question)}
                    className={isOpen ? 'question-card question-card--open' : 'question-card'}
                    aria-current={current === question.key ? 'true' : undefined}
                    onFocus={() => setCurrent(question.key)}
                  >
                    <div className="question-card-head">
                      <button
                        type="button"
                        className="question-card-toggle"
                        aria-expanded={isOpen}
                        aria-controls={ids.body(question)}
                        onClick={() => toggle(question)}
                      >
                        <span className="question-card-chevron" aria-hidden="true" />
                        <span id={ids.label(question)} className="question-card-label">
                          Question {number}
                        </span>
                        {!isOpen && (
                          <span className="question-card-summary">
                            {question.prompt.trim() || 'Untitled question'}
                            {answer ? <span className="muted"> · Answer: {answer}</span> : null}
                          </span>
                        )}
                        {!isOpen && (problemQuestions.has(index) || needs) && (
                          <span
                            className={
                              problemQuestions.has(index)
                                ? 'builder-toc-need builder-toc-need--bad'
                                : 'builder-toc-need'
                            }
                          >
                            {problemQuestions.has(index) ? 'Fix this question' : needs}
                          </span>
                        )}
                      </button>
                      <div className="question-card-tools">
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
                          disabled={index === count - 1}
                          aria-label={`Move question ${number} down`}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className="button button--danger button--small"
                          onClick={() => removeQuestion(index)}
                          disabled={count === 1}
                          aria-label={`Remove question ${number}`}
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div
                        id={ids.body(question)}
                        className="question-card-body"
                        role="group"
                        aria-labelledby={ids.label(question)}
                      >
                        <label className="field" htmlFor={ids.prompt(question)}>
                          <span className="visually-hidden">Question {number}</span>
                          <input
                            id={ids.prompt(question)}
                            className="question-prompt"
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
                                        ids.choice(
                                          question,
                                          Math.min(c, question.choices.length - 2),
                                        ),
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
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
            {fieldError(issueKey.questions)}
            <button
              type="button"
              className="button button--secondary builder-add-end"
              onClick={() => addQuestion()}
            >
              + Add question {count + 1}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
