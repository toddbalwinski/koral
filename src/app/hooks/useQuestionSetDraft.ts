import { useMemo, useState } from 'react'
import { parseQuestionSet, questionSetIssues } from '@/lib/questionSet'
import { draftToCandidate, dropBlankQuestions } from '@/lib/questionSetDraft'
import type { QuestionSetDraft } from '@/lib/questionSetDraft'
import type { QuestionSet } from '@/lib/types'

/**
 * Editor state plus validation for QuestionSetEditor. Errors appear after the first
 * save attempt and then update as the teacher fixes them.
 */
export function useQuestionSetDraft(initial: () => QuestionSetDraft) {
  const [draft, setDraft] = useState(initial)
  const [showErrors, setShowErrors] = useState(false)
  const [focusErrorsSignal, setFocusErrorsSignal] = useState(0)

  const errors = useMemo(() => {
    const map = new Map<string, string>()
    if (!showErrors) return map
    for (const issue of questionSetIssues(draftToCandidate(draft))) {
      if (!map.has(issue.key)) map.set(issue.key, issue.message)
    }
    return map
  }, [draft, showErrors])

  /** The validated question set, or null after showing the teacher what to fix. */
  function validate(): QuestionSet | null {
    const pruned = dropBlankQuestions(draft)
    if (pruned !== draft) setDraft(pruned)
    const candidate = draftToCandidate(pruned)
    if (questionSetIssues(candidate).length > 0) {
      setShowErrors(true)
      setFocusErrorsSignal((n) => n + 1)
      return null
    }
    // Same rules as questionSetIssues, so this only throws if the two ever disagree.
    return parseQuestionSet(candidate)
  }

  function reset(next: QuestionSetDraft) {
    setDraft(next)
    setShowErrors(false)
  }

  return { draft, setDraft, reset, errors, focusErrorsSignal, validate }
}
