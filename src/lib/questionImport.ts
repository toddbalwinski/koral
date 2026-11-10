// Turns spreadsheet rows into editable questions (backlog #1). One row per question:
//   question, right answer, wrong answer, wrong answer, wrong answer
// The kind of question follows from the row, so teachers don't need a type column.
import { parseNumber } from '@/lib/grading'
import { BLANK, LIMITS, TRUE_FALSE_CHOICES } from '@/lib/questionSet'
import { emptyQuestion } from '@/lib/questionSetDraft'
import type { DraftQuestion } from '@/lib/questionSetDraft'

export type ImportResult = {
  questions: DraftQuestion[]
  /** Rows that were left out, with why (row numbers as the teacher sees them, from 1). */
  skipped: { row: number; reason: string }[]
}

/**
 * Rows from parseRows() to draft questions:
 * - True and False as the two answers: a true/false question
 * - a right answer and 1-3 wrong ones: multiple choice (a word bank if the question has ___);
 *   the right answer goes in a different place on each row
 * - one answer and ___ in the question: fill in the blank by typing
 * - one answer that is a number: a number answer
 * A first row that starts with "question" is a header and is skipped.
 */
export function importQuestions(rows: readonly string[][]): ImportResult {
  const questions: DraftQuestion[] = []
  const skipped: ImportResult['skipped'] = []
  rows.forEach((cells, i) => {
    const row = i + 1
    const [prompt = '', ...answers] = cells.filter((c) => c !== '')
    if (i === 0 && /^question/i.test(prompt)) return
    const base = { ...emptyQuestion(), prompt }
    if (answers.length === 0) {
      skipped.push({ row, reason: 'No answer after the question.' })
      return
    }
    if (answers.length === 1) {
      const [answer] = answers
      if (prompt.includes(BLANK)) {
        questions.push({ ...base, type: 'text', choices: [answer] })
      } else if (parseNumber(answer)) {
        questions.push({ ...base, type: 'number', choices: [answer] })
      } else {
        skipped.push({
          row,
          reason: `Add wrong answers to make it multiple choice, or put ${BLANK} in the question for a typed answer.`,
        })
      }
      return
    }
    const [right, ...wrong] = answers
    if (answers.length === 2 && answers.every((a) => /^(true|false)$/i.test(a))) {
      questions.push({
        ...base,
        choices: [...TRUE_FALSE_CHOICES],
        answerIndex: /^true$/i.test(right) ? 0 : 1,
      })
      return
    }
    const kept = wrong.slice(0, LIMITS.maxChoices - 1)
    if (wrong.length > kept.length) {
      skipped.push({ row, reason: `Only the first ${kept.length} wrong answers were kept.` })
    }
    const at = i % (kept.length + 1)
    const choices = [...kept]
    choices.splice(at, 0, right)
    questions.push({
      ...base,
      type: prompt.includes(BLANK) ? 'blank' : 'choice',
      choices,
      answerIndex: at,
    })
  })
  return { questions, skipped }
}
