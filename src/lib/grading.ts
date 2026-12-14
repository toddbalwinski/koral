// How each question type is graded. submit_answer() in supabase/migrations grades on the
// server with the same rules (answer_key, answer_number); this copy grades teacher previews
// and shows teachers the right answer. Change both together.
import type { AnswerSubmission, Question } from '@/lib/types'

/** Integers and decimals ("12", "-0.5", ".5", "5."), or a fraction with digits on both sides ("3/4"). */
const DECIMAL = /^-?(\d+\.?\d*|\.\d+)$/
const FRACTION = /^-?\d+\/\d+$/
/** A whole number, one space, then a fraction: "4 1/2", "-2 3/4". */
const MIXED = /^(-?)(\d+) (\d+)\/(\d+)$/

/** Typed answers compare without case or extra spaces: " New  York " matches "new york". */
export function answerKey(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * A typed number as an exact fraction n/d (d > 0), or null if it isn't one. Thousands commas
 * are ignored ("1,000" is 1000), as are spaces in a whole number or decimal ("1 000") and around
 * a fraction's slash ("3 / 4"). "4 1/2" is a mixed number: four and a half. No rounding: 1/3 is
 * not 0.333.
 */
export function parseNumber(text: string): { n: bigint; d: bigint } | null {
  const s = text
    .replace(/,/g, '')
    .trim()
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
  const mixed = MIXED.exec(s)
  if (mixed) {
    const [, sign, whole, top, bottom] = mixed
    const d = BigInt(bottom)
    if (d === 0n) return null
    const n = BigInt(whole) * d + BigInt(top)
    return { n: sign ? -n : n, d }
  }
  if (s.includes('/')) {
    if (!FRACTION.test(s)) return null
    const [n, d] = s.split('/').map(BigInt)
    return d === 0n ? null : { n, d }
  }
  // Spaces between digits are thousands separators here: "1 000".
  const compact = s.replace(/ /g, '')
  if (!DECIMAL.test(compact)) return null
  const negative = compact.startsWith('-')
  const [whole, fraction = ''] = compact.replace('-', '').split('.')
  const n = BigInt((whole || '0') + fraction)
  return { n: negative ? -n : n, d: 10n ** BigInt(fraction.length) }
}

/** True when two typed numbers are the same value: "2/4" and "0.5", "1,000" and "1000". */
export function sameNumber(a: string, b: string): boolean {
  const x = parseNumber(a)
  const y = parseNumber(b)
  return x !== null && y !== null && x.n * y.d === y.n * x.d
}

function sameSet(a: readonly number[], b: readonly number[]): boolean {
  const x = [...new Set(a)].sort((m, n) => m - n)
  const y = [...new Set(b)].sort((m, n) => m - n)
  return x.length === y.length && x.every((v, i) => v === y[i])
}

/** The right list for an 'order' or 'match' question: the items in order, or each left's right. */
function correctList(question: Question): string[] | null {
  if (question.type === 'order') return question.items
  if (question.type === 'match') return question.pairs.map((p) => p.right)
  return null
}

/** The right order or pairs as words: "a → b → c", "cat → kitten; dog → puppy". */
function listText(question: Question): string | null {
  if (question.type === 'order') return question.items.join(' → ')
  if (question.type === 'match')
    return question.pairs.map((p) => `${p.left} → ${p.right}`).join('; ')
  return null
}

/** Whether an answer is right. A timeout (choiceIndex -1) or an answer of the wrong kind is wrong. */
export function gradeAnswer(question: Question, answer: AnswerSubmission): boolean {
  switch (question.type) {
    case 'order':
    case 'match': {
      const want = correctList(question)!
      return (
        answer.list !== undefined &&
        answer.list.length === want.length &&
        answer.list.every((item, i) => item === want[i])
      )
    }
    case 'text':
      return (
        answer.text !== undefined &&
        question.answers.some((a) => answerKey(a) === answerKey(answer.text!))
      )
    case 'number':
      return answer.text !== undefined && sameNumber(question.answer, answer.text)
    case 'multi':
      return (
        answer.choiceIndexes !== undefined &&
        answer.choiceIndexes.length > 0 &&
        sameSet(answer.choiceIndexes, question.answerIndexes)
      )
    default:
      return answer.choiceIndex === question.answerIndex
  }
}

/** The right answer in the shape a game shows it, for games that reveal answers. */
export function revealFor(question: Question): {
  correctIndex: number | null
  correctIndexes: number[] | null
  correctText: string | null
} {
  switch (question.type) {
    case 'order':
    case 'match':
      return { correctIndex: null, correctIndexes: null, correctText: listText(question) }
    case 'text':
      return { correctIndex: null, correctIndexes: null, correctText: question.answers[0] }
    case 'number':
      return { correctIndex: null, correctIndexes: null, correctText: question.answer }
    case 'multi':
      return { correctIndex: null, correctIndexes: question.answerIndexes, correctText: null }
    default:
      return { correctIndex: question.answerIndex, correctIndexes: null, correctText: null }
  }
}

/** The right answer as words, for teachers: "Paris or paris", "2, 4", "3/4". */
export function correctAnswerText(question: Question): string {
  switch (question.type) {
    case 'order':
    case 'match':
      return listText(question)!
    case 'text':
      return question.answers.join(' or ')
    case 'number':
      return question.answer
    case 'multi':
      return question.answerIndexes.map((i) => question.choices[i]).join(', ')
    default:
      return question.choices[question.answerIndex] ?? ''
  }
}
