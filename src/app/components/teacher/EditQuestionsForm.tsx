import { useState } from 'react'
import { QuestionBuilder } from '@/app/components/teacher/QuestionBuilder'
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

/** Edits a saved question set in the full-screen builder. Earlier results are kept (see save_question_set). */
export function EditQuestionsForm({
  contentId,
  questionSet,
  onSaved,
  onCancel,
}: EditQuestionsFormProps) {
  const editor = useQuestionSetDraft(() => draftFrom(questionSet, { copy: false }))
  const [dirty, setDirty] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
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
    />
  )
}
