import { useState } from 'react'
import { errorMessage } from '@/lib/errors'
import { questionForBank } from '@/lib/questionSetDraft'
import type { DraftQuestion, QuestionSetDraft } from '@/lib/questionSetDraft'
import { saveToBank } from '@/lib/teacherBank'

/** "Save to bank" in the builder: which questions went in this time, and the last message. */
export function useBankSaver(draft: QuestionSetDraft) {
  const [banked, setBanked] = useState<ReadonlySet<string>>(new Set())
  const [bankNote, setBankNote] = useState<string | null>(null)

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

  return { banked, bankNote, bankQuestion }
}
