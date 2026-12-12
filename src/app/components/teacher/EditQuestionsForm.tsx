import { useState } from 'react'
import { QuestionBuilder } from '@/app/components/teacher/QuestionBuilder'
import { useLeaveWarning } from '@/app/hooks/useLeaveWarning'
import { useQuestionSetDraft } from '@/app/hooks/useQuestionSetDraft'
import { errorMessage } from '@/lib/errors'
import { draftFrom } from '@/lib/questionSetDraft'
import type { Labels } from '@/lib/labels'
import { labelQuestionSet, saveQuestionSet } from '@/lib/questionSets'
import type { QuestionSet } from '@/lib/types'

type EditQuestionsFormProps = {
  contentId: string
  questionSet: QuestionSet
  labels: Labels
  onSaved: () => void
  onCancel: () => void
  /** The game being edited, so worksheet drafts suit it. */
  template?: string | null
}

/** Edits a saved question set in the full-screen builder. Earlier results are kept (see save_question_set). */
export function EditQuestionsForm({
  contentId,
  questionSet,
  labels,
  onSaved,
  onCancel,
  template = null,
}: EditQuestionsFormProps) {
  const editor = useQuestionSetDraft(() => draftFrom(questionSet, { copy: false, labels }))
  const [dirty, setDirty] = useState(false)
  useLeaveWarning(dirty)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    setError(null)
    const validated = editor.validate()
    if (!validated) return
    setPending(true)
    try {
      const savedId = await saveQuestionSet(contentId, validated)
      const { subject, tags } = editor.draft
      if (subject !== labels.subject || tags.join('\n') !== labels.tags.join('\n')) {
        await labelQuestionSet(savedId, { subject, tags })
      }
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setPending(false)
    }
  }

  function close() {
    if (
      dirty &&
      !window.confirm('Leave without saving? Your changes to these questions will be lost.')
    ) {
      return
    }
    onCancel()
  }

  return (
    <QuestionBuilder
      heading="Edit questions"
      note="Changes apply to every game that uses these questions. Results from earlier plays stay as they were. Games that can't play typed or pick-all questions play them as a Quiz."
      draft={editor.draft}
      onChange={(draft) => {
        setDirty(true)
        editor.setDraft(draft)
      }}
      errors={editor.errors}
      focusErrorsSignal={editor.focusErrorsSignal}
      primaryLabel={pending ? 'Saving…' : 'Save questions'}
      onPrimary={() => void save()}
      pending={pending}
      error={error}
      onClose={close}
      template={template}
    />
  )
}
