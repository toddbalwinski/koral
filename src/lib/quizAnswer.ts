import { parseNumber } from '@/lib/grading'
import type { AnswerResult, AnswerSubmission, PlayableQuestion } from '@/lib/types'

// The Quiz game's answer rules, apart from its screen: what each question type sends, what to
// say when an answer isn't ready, and how a graded answer is shown. The server grades.

/** An answer without the question id and time, which the quiz adds. */
export type QuizAnswer = Omit<AnswerSubmission, 'questionId' | 'elapsedMs'>

/** What the student has put in so far for the question on screen. */
export type QuizInput = { picks: number[]; order: string[]; matches: string[]; typed: string }

/** Typed word or number. */
export function isTyped(question: PlayableQuestion | undefined): boolean {
  return question?.type === 'text' || question?.type === 'number'
}

/** Put in order or matching. */
export function isList(question: PlayableQuestion | undefined): boolean {
  return question?.type === 'order' || question?.type === 'match'
}

/** Answered with Check rather than a tap. */
export function isChecked(question: PlayableQuestion | undefined): boolean {
  return isTyped(question) || isList(question) || question?.type === 'multi'
}

/** What a list question starts as: the shuffled items, or no matches picked yet. */
export function startingList(question: PlayableQuestion | undefined): string[] {
  if (question?.type === 'order') return [...question.choices]
  if (question?.type === 'match') return (question.lefts ?? []).map(() => '')
  return []
}

/** Check: the answer to send, or a hint when it isn't ready. */
export function checkAnswer(
  question: PlayableQuestion,
  input: QuizInput,
): { answer: QuizAnswer } | { hint: string } {
  if (question.type === 'multi') {
    if (input.picks.length === 0) return { hint: 'Pick at least one answer.' }
    return { answer: { choiceIndexes: input.picks } }
  }
  if (question.type === 'order') return { answer: { list: input.order } }
  if (question.type === 'match') {
    if (input.matches.some((m) => !m)) return { hint: 'Match every item first.' }
    return { answer: { list: input.matches } }
  }
  if (!input.typed.trim()) return { hint: 'Type your answer first.' }
  if (question.type === 'number' && !parseNumber(input.typed)) {
    return { hint: 'Type a number, like 12, 0.5 or 3/4.' }
  }
  return { answer: { text: input.typed } }
}

/** The list with one item moved from one place to another. */
export function moveItem(list: readonly string[], from: number, to: number): string[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/** The right answer as text, when the server shows it. */
export function shownAnswer(
  question: PlayableQuestion,
  result: AnswerResult | null,
): string | null {
  if (isTyped(question) || isList(question)) return result?.correctText ?? null
  const right = result?.correctIndex
  return right !== null && right !== undefined ? question.choices[right] : null
}

/** What fills the blank once answered: the student's answer if right, else the right one if shown. */
export function blankFill(
  question: PlayableQuestion,
  result: AnswerResult | null,
  typed: string,
): string | null {
  if (!result) return null
  if (!result.isCorrect) return shownAnswer(question, result)
  if (isTyped(question)) return typed.trim()
  const chosen = result.chosenIndex
  return chosen !== null && chosen !== undefined ? question.choices[chosen] : null
}

/** A choice button's classes: picked, and once graded, right or wrong. */
export function choiceClass(
  question: PlayableQuestion,
  i: number,
  picks: readonly number[],
  result: AnswerResult | null,
): string {
  const multi = question.type === 'multi'
  const chosen = multi ? picks.includes(i) : result?.chosenIndex === i
  let mark: string | false = false
  if (result) {
    const known = multi ? result.correctIndexes : result.correctIndex
    const correct = multi ? (result.correctIndexes ?? []).includes(i) : result.correctIndex === i
    // With answers shown, mark the right ones and any wrong picks; hidden, only the pick.
    if (known !== null && known !== undefined) {
      mark = correct ? 'quiz-choice--right' : chosen && 'quiz-choice--wrong'
    } else if (chosen) {
      mark = result.isCorrect ? 'quiz-choice--right' : 'quiz-choice--wrong'
    }
  }
  return ['quiz-choice', chosen && 'quiz-choice--picked', mark].filter(Boolean).join(' ')
}

/** After grading: "Right!", "Time's up." or "Not quite.", and the answer when it's shown. */
export function feedbackLine(question: PlayableQuestion, result: AnswerResult): string {
  if (result.isCorrect) return 'Right!'
  const lead = result.chosenIndex === -1 ? "Time's up." : 'Not quite.'
  if (question.type === 'multi' && result.correctIndexes) {
    return `${lead} The right answers are highlighted.`
  }
  const answer = shownAnswer(question, result)
  return answer ? `${lead} The answer is ${answer}.` : lead
}

/** One step of the progress bar: right, wrong, the current question, or still to come. */
export function progressStepClass(i: number, marks: readonly boolean[], index: number): string {
  if (i < marks.length) {
    return marks[i]
      ? 'quiz-progress-step quiz-progress-step--right'
      : 'quiz-progress-step quiz-progress-step--wrong'
  }
  return i === index ? 'quiz-progress-step quiz-progress-step--now' : 'quiz-progress-step'
}
