import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { BuilderIds } from '@/app/components/teacher/builderIds'
import type { WorksheetSuggestions } from '@/app/components/teacher/WorksheetImport'
import {
  arrowAfterMove,
  finishQuestionAt,
  moveQuestionAt,
  removeQuestionAt,
} from '@/lib/questionList'
import {
  emptyQuestion,
  emptyTrueFalseQuestion,
  questionNeeds,
  questionsWithIssues,
  rowLimits,
  withoutChoice,
} from '@/lib/questionSetDraft'
import type { DraftQuestion, QuestionSetDraft } from '@/lib/questionSetDraft'

type Options = {
  draft: QuestionSetDraft
  onChange: (draft: QuestionSetDraft) => void
  ids: BuilderIds
  focusLater: (id: string, card?: string) => void
  errors: ReadonlyMap<string, string>
  focusErrorsSignal: number
}

/**
 * The builder's questions: which cards are open, which one is current, and every edit to the
 * list, including the typing flow (Enter moves on, Backspace in an empty extra row removes it).
 */
export function useBuilderQuestions({
  draft,
  onChange,
  ids,
  focusLater,
  errors,
  focusErrorsSignal,
}: Options) {
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(draft.questions[0] ? [draft.questions[0].key] : []),
  )
  const [current, setCurrent] = useState<string | null>(draft.questions[0]?.key ?? null)

  // After a failed save, open every question with a problem (during render, so the cards are
  // there when the builder's effect focuses the first problem).
  const [seenSignal, setSeenSignal] = useState(0)
  if (focusErrorsSignal !== seenSignal) {
    setSeenSignal(focusErrorsSignal)
    const bad = questionsWithIssues(errors.keys())
    setOpen(new Set([...open, ...draft.questions.filter((_, i) => bad.has(i)).map((q) => q.key)]))
  }

  const allOpen = draft.questions.every((q) => open.has(q.key))
  const setQuestions = (questions: DraftQuestion[]) => onChange({ ...draft, questions })
  const updateQuestion = (index: number, patch: Partial<DraftQuestion>) =>
    setQuestions(draft.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)))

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

  function toggleAll() {
    setOpen(allOpen ? new Set() : new Set(draft.questions.map((q) => q.key)))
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

  function addQuestion(trueFalse = false) {
    const question = trueFalse ? emptyTrueFalseQuestion() : emptyQuestion()
    setQuestions([...draft.questions, question])
    select(question)
  }

  function removeQuestion(index: number) {
    const { remaining, neighbour } = removeQuestionAt(draft.questions, index)
    setQuestions(remaining)
    if (neighbour) select(neighbour)
    else focusLater(ids.addQuestion)
  }

  function moveQuestion(index: number, delta: -1 | 1) {
    const moved = draft.questions[index]
    const questions = moveQuestionAt(draft.questions, index, delta)
    setQuestions(questions)
    // Keep focus on the button that was pressed, unless it just became disabled.
    const arrow = arrowAfterMove(index + delta, questions.length, delta)
    focusLater(arrow === 'up' ? ids.up(moved) : ids.down(moved))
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
      const done = finishQuestionAt(draft.questions, index, {
        dropEmptyRow: value.trim() === '' && canRemove,
      })
      setQuestions(done.questions)
      select(done.next)
    } else {
      updateQuestion(index, { choices: [...question.choices, ''] })
      focusLater(ids.choice(question, choice + 1))
    }
  }

  return {
    open,
    current,
    setCurrent,
    allOpen,
    select,
    toggle,
    toggleAll,
    addImported,
    addQuestion,
    removeQuestion,
    moveQuestion,
    updateQuestion,
    removeChoice,
    handlePromptKey,
    handleChoiceKey,
    focusLater,
  }
}

export type BuilderQuestions = ReturnType<typeof useBuilderQuestions>
