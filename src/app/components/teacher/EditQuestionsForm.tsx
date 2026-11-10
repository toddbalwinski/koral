import { useState } from 'react'
import type { FormEvent } from 'react'
import { QuestionSetEditor } from '@/app/components/teacher/QuestionSetEditor'
import { useQuestionSetDraft } from '@/app/hooks/useQuestionSetDraft'
import { errorMessage } from '@/lib/errors'
import { draftFrom } from '@/lib/questionSetDraft'
import { saveQuestionSet } from '@/lib/questionSets'
import type { QuestionSet } from '@/lib/types'

type EditQuestionsFormProps = {
  contentId: string
  questionSet: QuestionSet
  onSaved: () => void
  onCancel: () => void
}

/** Edits a saved question set. Results from earlier plays are kept (see save_question_set). */
export function EditQuestionsForm({
  contentId,
  questionSet,
  onSaved,
  onCancel,
}: EditQuestionsFormProps) {
  const editor = useQuestionSetDraft(() => draftFrom(questionSet, { copy: false }))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const validated = editor.validate()
    if (!validated) return
    setPending(true)
    try {
      await saveQuestionSet(contentId, validated)
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setPending(false)
    }
  }

  return (
    <form className="card form form--wide" onSubmit={handleSubmit} noValidate>
      <h3>Edit questions: {questionSet.title}</h3>
      <p className="muted">
        Changes apply to every game that uses these questions. Results from earlier plays stay as
        they were.
      </p>
      <QuestionSetEditor
        draft={editor.draft}
        onChange={editor.setDraft}
        errors={editor.errors}
        focusErrorsSignal={editor.focusErrorsSignal}
      />
      {editor.errors.size > 0 && (
        <p className="form-error" role="alert">
          Fix the highlighted {editor.errors.size === 1 ? 'problem' : 'problems'} to save.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button type="submit" className="button button--primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save questions'}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
