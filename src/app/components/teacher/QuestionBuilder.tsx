import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AddPanels } from '@/app/components/teacher/AddPanels'
import { BuilderBar } from '@/app/components/teacher/BuilderBar'
import { BuilderMeta } from '@/app/components/teacher/BuilderMeta'
import { BuilderNav } from '@/app/components/teacher/BuilderNav'
import type { AddPanel } from '@/app/components/teacher/BuilderNav'
import { builderIds } from '@/app/components/teacher/builderIds'
import { fieldErrors } from '@/app/components/teacher/fieldErrors'
import { QuestionCard } from '@/app/components/teacher/QuestionCard'
import { useBankSaver } from '@/app/hooks/useBankSaver'
import { useBuilderQuestions } from '@/app/hooks/useBuilderQuestions'
import { useFocusLater } from '@/app/hooks/useFocusLater'
import { issueKey } from '@/lib/questionSet'
import { topicSuggestions } from '@/lib/questionList'
import { questionNeeds, questionsWithIssues } from '@/lib/questionSetDraft'
import type { QuestionSetDraft } from '@/lib/questionSetDraft'
import { getWorksheetJobState, registerReviewTarget } from '@/lib/worksheetJob'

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
  const ids = builderIds(useId())
  const dialogRef = useRef<HTMLDialogElement>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const focusLater = useFocusLater()
  // One adding panel at a time: opening one closes the others. A finished worksheet draft the
  // teacher asked to review (from the toast) opens straight into the worksheet panel.
  const [panel, setPanel] = useState<AddPanel | null>(() =>
    getWorksheetJobState().job?.review ? 'worksheet' : null,
  )
  useEffect(() => registerReviewTarget(() => setPanel('worksheet')), [])
  const closePanel = () => setPanel(null)
  const { banked, bankNote, bankQuestion } = useBankSaver(draft)
  const builder = useBuilderQuestions({
    draft,
    onChange,
    ids,
    focusLater,
    errors,
    focusErrorsSignal,
  })
  const { errorProps, fieldError } = fieldErrors(errors, ids.error)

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
    if (focusErrorsSignal === 0) return
    mainRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusErrorsSignal])

  const problemQuestions = questionsWithIssues(errors.keys())
  const count = draft.questions.length
  // A question marked "Fix this question" isn't ready, even when every box is filled.
  const ready = draft.questions.filter(
    (q, i) => questionNeeds(q) === null && !problemQuestions.has(i),
  ).length

  return (
    <dialog
      ref={dialogRef}
      className="builder"
      aria-labelledby={ids.heading}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <BuilderBar
        headingId={ids.heading}
        heading={heading}
        ready={ready}
        count={count}
        primaryLabel={primaryLabel}
        onPrimary={onPrimary}
        pending={pending}
        onClose={onClose}
        error={error}
        hasErrors={errors.size > 0}
        problemQuestions={problemQuestions.size}
      />

      <div className="builder-body">
        <BuilderNav
          questions={draft.questions}
          problemQuestions={problemQuestions}
          builder={builder}
          addQuestionId={ids.addQuestion}
          panel={panel}
          onPanel={setPanel}
        />

        <div className="builder-main" ref={mainRef}>
          <div className="builder-sheet">
            <BuilderMeta
              draft={draft}
              onChange={onChange}
              titleId={ids.title}
              gradeId={ids.grade}
              onTitleEnter={() => {
                const first = draft.questions[0]
                if (first) builder.select(first)
              }}
              errorProps={errorProps}
              fieldError={fieldError}
            />
            {note && <p className="muted builder-note">{note}</p>}
            <p className="muted question-editor-hint">
              Press <kbd>Enter</kbd> to jump to the next box. <kbd>Enter</kbd> on an empty choice
              opens the next question.
            </p>
            <p className="muted builder-bank-note" role="status">
              {bankNote}
            </p>

            <AddPanels
              panel={panel}
              draft={draft}
              template={template}
              onChange={onChange}
              onImported={builder.addImported}
              onClose={closePanel}
            />

            <ol className="question-list">
              {draft.questions.map((question, index) => (
                <QuestionCard
                  key={question.key}
                  question={question}
                  index={index}
                  count={count}
                  isOpen={builder.open.has(question.key)}
                  problem={problemQuestions.has(index)}
                  banked={banked.has(question.key)}
                  onBank={() => void bankQuestion(question, index + 1)}
                  ids={ids}
                  builder={builder}
                  errorProps={errorProps}
                  fieldError={fieldError}
                />
              ))}
            </ol>
            {/* Skills already used in this set, offered as suggestions. */}
            <datalist id="question-topics">
              {topicSuggestions(draft.questions).map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            {fieldError(issueKey.questions)}
            <button
              type="button"
              className="button button--secondary builder-add-end"
              onClick={() => builder.addQuestion()}
            >
              + Add question {count + 1}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
