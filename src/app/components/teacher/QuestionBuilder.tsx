import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { QuestionBankPicker } from '@/app/components/teacher/QuestionBankPicker'
import { QuestionChoices } from '@/app/components/teacher/QuestionChoices'
import { QuestionPicture } from '@/app/components/teacher/QuestionPicture'
import { SetLabelsFields } from '@/app/components/teacher/SetLabelsFields'
import { errorMessage } from '@/lib/errors'
import { QuestionImport } from '@/app/components/teacher/QuestionImport'
import { WorksheetImport } from '@/app/components/teacher/WorksheetImport'
import type { WorksheetSuggestions } from '@/app/components/teacher/WorksheetImport'
import { issueKey, LIMITS } from '@/lib/questionSet'
import {
  addBankQuestions,
  addSavedQuestions,
  draftAnswer,
  emptyQuestion,
  emptyTrueFalseQuestion,
  kindOf,
  questionForBank,
  questionNeeds,
  questionsWithIssues,
  rowLimits,
  toTrueFalse,
  withoutChoice,
  withType,
} from '@/lib/questionSetDraft'
import type { DraftQuestion, Kind, QuestionSetDraft } from '@/lib/questionSetDraft'
import { saveToBank } from '@/lib/teacherBank'
import { getWorksheetJobState, registerReviewTarget } from '@/lib/worksheetJob'
import { GRADE_LEVELS } from '@/lib/types'
import type { GradeLevel } from '@/lib/types'

/** The remove glyph on a row (the button carries an aria-label). */

const KINDS: { value: Kind; label: string; note: string }[] = [
  {
    value: 'choice',
    label: 'Multiple choice',
    note: 'Pick the circle next to the correct answer.',
  },
  { value: 'tf', label: 'True or false', note: 'Pick the circle next to the correct answer.' },
  {
    value: 'blank',
    label: 'Fill in the blank (word bank)',
    note: 'Students tap the word that fills the blank. Plays in every game.',
  },
  {
    value: 'text',
    label: 'Fill in the blank (typed)',
    note: "Students type the missing word. Any answer listed counts; case and extra spaces don't matter. Plays in the Quiz game.",
  },
  {
    value: 'number',
    label: 'Number answer',
    note: 'Students type a number. 1/2 and 0.5 count as the same. Plays in the Quiz game.',
  },
  {
    value: 'multi',
    label: 'Pick all that apply',
    note: 'Check every right answer. Students must pick exactly those. Plays in the Quiz game.',
  },
  {
    value: 'order',
    label: 'Put in order',
    note: 'Type the items in the right order, first at the top. Students see them shuffled. Plays in the Quiz game.',
  },
  {
    value: 'match',
    label: 'Matching',
    note: 'Type each item and what it matches with. Students see the matches shuffled. Plays in the Quiz game.',
  },
]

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
  /** The game these questions are for, if chosen (worksheet drafts are written to suit it). */
  template?: string | null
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
  template = null,
}: QuestionBuilderProps) {
  const uid = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  // Element to focus (and card to scroll to) after the next render; it may not exist yet.
  const pendingFocus = useRef<{ id: string; card?: string } | null>(null)
  // One adding panel at a time: opening one closes the others. A finished worksheet draft the
  // teacher asked to review (from the toast) opens straight into the worksheet panel.
  const [panel, setPanel] = useState<'bank' | 'import' | 'worksheet' | null>(() =>
    getWorksheetJobState().job?.review ? 'worksheet' : null,
  )
  useEffect(() => registerReviewTarget(() => setPanel('worksheet')), [])
  const bankOpen = panel === 'bank'
  const importOpen = panel === 'import'
  const worksheetOpen = panel === 'worksheet'
  const closePanel = () => setPanel(null)
  // "Save to bank": which questions went in this time, and the last message about it.
  const [banked, setBanked] = useState<ReadonlySet<string>>(new Set())
  const [bankNote, setBankNote] = useState<string | null>(null)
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

  async function bankQuestion(question: DraftQuestion, number: number) {
    const ready = questionForBank(question)
    if (typeof ready === 'string') {
      setBankNote(`Question ${number} can't be saved yet: ${ready}`)
      return
    }
    setBanked(new Set([...banked, question.key]))
    try {
      await saveToBank(ready, { ...draft, source: question.aiDrafted ? 'ai' : 'teacher' })
      setBankNote(
        `Question ${number} is in your bank${question.image ? ' (without its picture)' : ''}. Find it under From the question bank, My questions.`,
      )
    } catch (err) {
      const next = new Set(banked)
      next.delete(question.key)
      setBanked(next)
      setBankNote(`Question ${number} wasn't saved: ${errorMessage(err)}`)
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    // A new set starts at its title; an existing one leaves focus on the bar. Opened to review a
    // worksheet draft, the panel takes focus instead.
    if (!draft.title && panel === null) document.getElementById(ids.title)?.focus()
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

  /** Adds imported questions (spreadsheet or worksheet), replacing an untouched starter question. */
  function addImported(imported: DraftQuestion[], suggestions?: WorksheetSuggestions) {
    const kept = draft.questions.filter((q) => questionNeeds(q) !== 'Not started')
    onChange({
      ...draft,
      // A worksheet draft suggests a title and subject; the teacher's own always win.
      title: draft.title.trim() || suggestions?.title || draft.title,
      subject: draft.subject ?? suggestions?.subject ?? null,
      questions: [...kept, ...imported],
    })
    if (imported[0]) select(imported[0])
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
    const limits = rowLimits(question)
    const canRemove = question.choices.length > limits.min

    if (event.key === 'Backspace' && value === '' && canRemove) {
      event.preventDefault()
      removeChoice(index, choice, ids.choice(question, Math.max(0, choice - 1)))
      return
    }
    if (event.key !== 'Enter') return
    event.preventDefault()

    if (!isLast) {
      document.getElementById(ids.choice(question, choice + 1))?.focus()
    } else if (value.trim() === '' || question.choices.length >= limits.max) {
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
              onClick={() => setPanel(bankOpen ? null : 'bank')}
              aria-expanded={bankOpen}
            >
              From the question bank
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setPanel(importOpen ? null : 'import')}
              aria-expanded={importOpen}
            >
              Import from a spreadsheet
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setPanel(worksheetOpen ? null : 'worksheet')}
              aria-expanded={worksheetOpen}
            >
              From a worksheet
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
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      Grade {g}
                    </option>
                  ))}
                </select>
                {fieldError(issueKey.gradeLevel)}
              </label>
            </div>
            <SetLabelsFields
              value={draft}
              onChange={({ subject, tags }) => onChange({ ...draft, subject, tags })}
            />
            {note && <p className="muted builder-note">{note}</p>}
            <p className="muted question-editor-hint">
              Press <kbd>Enter</kbd> to jump to the next box. <kbd>Enter</kbd> on an empty choice
              opens the next question.
            </p>
            <p className="muted builder-bank-note" role="status">
              {bankNote}
            </p>

            {importOpen && <QuestionImport onClose={closePanel} onAdd={addImported} />}
            {worksheetOpen && (
              <WorksheetImport
                gradeLevel={draft.gradeLevel}
                template={template}
                onClose={closePanel}
                onAdd={addImported}
              />
            )}
            {bankOpen && (
              <QuestionBankPicker
                initialGrade={draft.gradeLevel}
                onClose={closePanel}
                onAdd={(questions) => onChange(addBankQuestions(draft, questions))}
                onAddSaved={(questions) => onChange(addSavedQuestions(draft, questions))}
              />
            )}

            <ol className="question-list">
              {draft.questions.map((question, index) => {
                const number = index + 1
                const isOpen = open.has(question.key)
                const answerName = `${uid}-${question.key}-answer`
                const kind = kindOf(question)
                // Rows with no right-answer control: typed answers, items in order, matches.
                const limits = rowLimits(question)
                const needs = questionNeeds(question)
                const answer = draftAnswer(question)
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
                          className="button button--ghost button--small"
                          onClick={() => void bankQuestion(question, number)}
                          disabled={banked.has(question.key)}
                          aria-label={`Save question ${number} to your bank`}
                        >
                          {banked.has(question.key) ? 'Saved' : 'Save to bank'}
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
                        <label className="field question-type">
                          <span>Question type</span>
                          <select
                            value={kind}
                            onChange={(e) => {
                              const next = e.target.value as Kind
                              updateQuestion(
                                index,
                                next === 'tf' ? toTrueFalse(question) : withType(question, next),
                              )
                            }}
                          >
                            {KINDS.map((k) => (
                              <option key={k.value} value={k.value}>
                                {k.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="field" htmlFor={ids.prompt(question)}>
                          <span className="visually-hidden">Question {number}</span>
                          <input
                            id={ids.prompt(question)}
                            className="question-prompt"
                            value={question.prompt}
                            onChange={(e) => updateQuestion(index, { prompt: e.target.value })}
                            onKeyDown={(e) => handlePromptKey(e, question)}
                            placeholder={
                              question.type === 'blank' || question.type === 'text'
                                ? 'Write the sentence with ___ for the blank, e.g. The cat ___ on the mat.'
                                : 'Type the question, e.g. 7 × 8 = ?'
                            }
                            maxLength={LIMITS.prompt}
                            {...errorProps(issueKey.question(index, 'prompt'))}
                          />
                          {fieldError(issueKey.question(index, 'prompt'))}
                          {fieldError(issueKey.question(index, 'id'))}
                        </label>
                        <QuestionPicture
                          image={question.image}
                          imageAlt={question.imageAlt}
                          label={`question ${number}`}
                          onChange={(picture) => updateQuestion(index, picture)}
                        />
                        {fieldError(issueKey.question(index, 'image'))}

                        <QuestionChoices
                          question={question}
                          index={index}
                          limits={limits}
                          answerName={answerName}
                          note={KINDS.find((k) => k.value === kind)?.note}
                          choiceId={ids.choice}
                          errorProps={errorProps}
                          fieldError={fieldError}
                          onUpdate={(patch) => updateQuestion(index, patch)}
                          onRemoveChoice={(c, focusId) => removeChoice(index, c, focusId)}
                          onChoiceKey={(e, c) => handleChoiceKey(e, index, question, c)}
                          focusLater={focusLater}
                        />
                        <label className="field question-why">
                          <span>
                            Why is it right?{' '}
                            <small>Optional. Students see it after a wrong answer.</small>
                          </span>
                          <input
                            value={question.explanation}
                            onChange={(e) => updateQuestion(index, { explanation: e.target.value })}
                            placeholder="e.g. 7 × 8 is seven eights: 8, 16, 24, 32, 40, 48, 56."
                            maxLength={LIMITS.explanation}
                            {...errorProps(issueKey.question(index, 'explanation'))}
                          />
                          {fieldError(issueKey.question(index, 'explanation'))}
                        </label>
                        <label className="field question-topic">
                          <span>
                            Skill{' '}
                            <small>Optional. Insights show how the class does per skill.</small>
                          </span>
                          <input
                            value={question.topic}
                            onChange={(e) => updateQuestion(index, { topic: e.target.value })}
                            placeholder="e.g. Fractions"
                            maxLength={LIMITS.topic}
                            list="question-topics"
                            {...errorProps(issueKey.question(index, 'topic'))}
                          />
                          {fieldError(issueKey.question(index, 'topic'))}
                        </label>
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
            {/* Skills already used in this set, offered as suggestions. */}
            <datalist id="question-topics">
              {[...new Set(draft.questions.map((q) => q.topic.trim()).filter(Boolean))].map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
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
