// Worksheet (PDF, photo or pasted text) to draft questions, through the draft-questions edge function
// (supabase/functions/draft-questions). Its rows go through importQuestions(), the same rules as a
// spreadsheet paste, and the teacher reviews them in the builder before anything is saved.
import { importQuestions } from '@/lib/questionImport'
import type { ImportResult } from '@/lib/questionImport'
import { LIMITS } from '@/lib/questionSet'
import type { DraftQuestion } from '@/lib/questionSetDraft'
import { supabase } from '@/lib/supabase'

/** One question as the function returns it. */
export type WorksheetItem = {
  prompt: string
  answer: string
  wrong: string[]
  explanation: string
  /** Empty when the model is sure; otherwise what the teacher should check. */
  check: string
}

export type WorksheetDraft = {
  questions: DraftQuestion[]
  /** Questions the model wasn't sure about, by prompt. */
  checks: { prompt: string; check: string }[]
  skipped: ImportResult['skipped']
  notes: string
  leftToday: number | null
}

export const WORKSHEET_MAX_BYTES = 10 * 1024 * 1024
export const WORKSHEET_TYPES = 'application/pdf,image/png,image/jpeg,image/webp,image/gif'

/** The function's rows to draft questions (pure; tested). */
export function worksheetDrafts(
  items: readonly WorksheetItem[],
): Omit<WorksheetDraft, 'notes' | 'leftToday'> {
  // A header row first, so a prompt that starts with "Question" is never taken for one.
  const result = importQuestions([
    ['question', 'answer'],
    ...items.map((i) => [i.prompt, i.answer, ...i.wrong.slice(0, LIMITS.maxChoices - 1)]),
  ])
  const skippedRows = new Set(result.skipped.map((s) => s.row))
  let next = 0
  const questions: DraftQuestion[] = []
  items.forEach((item, i) => {
    if (skippedRows.has(i + 2)) return
    const q = result.questions[next++]
    questions.push({ ...q, explanation: item.explanation.trim().slice(0, LIMITS.explanation) })
  })
  return {
    questions,
    checks: items
      .filter((i) => i.check.trim())
      .map((i) => ({ prompt: i.prompt, check: i.check.trim() })),
    // Row numbers as the teacher counts questions (the header isn't one).
    skipped: result.skipped.map((s) => ({ ...s, row: s.row - 1 })),
  }
}

function base64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/** Sends a worksheet to the function and returns draft questions. Throws with a message for the teacher. */
export async function draftFromWorksheet(input: {
  file?: File
  text?: string
  gradeLevel: number
  count: number
}): Promise<WorksheetDraft> {
  const body = {
    gradeLevel: input.gradeLevel,
    count: input.count,
    ...(input.file
      ? { file: { data: await base64(input.file), mediaType: input.file.type } }
      : { text: input.text ?? '' }),
  }
  const { data, error } = await supabase.functions.invoke('draft-questions', { body })
  if (error) {
    // The function replies { error } with a status; supabase-js keeps the response in `context`.
    const message = await (error as { context?: Response }).context
      ?.json()
      .then((j: { error?: string }) => j.error)
      .catch(() => undefined)
    throw new Error(message ?? "We couldn't draft questions right now. Try again in a minute.")
  }
  const reply = data as { questions: WorksheetItem[]; notes: string; leftToday: number | null }
  return { ...worksheetDrafts(reply.questions), notes: reply.notes, leftToday: reply.leftToday }
}
