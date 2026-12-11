import { emptyQuestion, withoutChoice } from '@/lib/questionSetDraft'
import type { DraftQuestion } from '@/lib/questionSetDraft'

// Pure edits to a draft's list of questions, as the question builder makes them.

/** The list with one question moved up (-1) or down (1). */
export function moveQuestionAt(
  questions: readonly DraftQuestion[],
  index: number,
  delta: -1 | 1,
): DraftQuestion[] {
  const next = [...questions]
  const [moved] = next.splice(index, 1)
  next.splice(index + delta, 0, moved)
  return next
}

/**
 * After a move, which arrow keeps focus: the one pressed, unless the question reached the end
 * of the list and that arrow is now disabled.
 */
export function arrowAfterMove(target: number, count: number, delta: -1 | 1): 'up' | 'down' {
  const atEdge = target === 0 || target === count - 1
  if (delta === -1) return atEdge ? 'down' : 'up'
  return atEdge ? 'up' : 'down'
}

/** The list without one question, and the question to open next (the one after, else before). */
export function removeQuestionAt(
  questions: readonly DraftQuestion[],
  index: number,
): { remaining: DraftQuestion[]; neighbour: DraftQuestion | undefined } {
  const remaining = questions.filter((_, i) => i !== index)
  return { remaining, neighbour: remaining[index] ?? remaining[index - 1] }
}

/**
 * Enter on a question's last row: "done with this question". An empty last row is dropped (when
 * the question may lose one), and the next question opens, added if there is none.
 */
export function finishQuestionAt(
  questions: readonly DraftQuestion[],
  index: number,
  { dropEmptyRow }: { dropEmptyRow: boolean },
): { questions: DraftQuestion[]; next: DraftQuestion } {
  const next = [...questions]
  const question = next[index]
  if (dropEmptyRow) next[index] = withoutChoice(question, question.choices.length - 1)
  const following = next[index + 1] ?? emptyQuestion()
  if (!next[index + 1]) next.push(following)
  return { questions: next, next: following }
}

/** Skills already used in a set, offered as suggestions (each once, in first-use order). */
export function topicSuggestions(questions: readonly DraftQuestion[]): string[] {
  return [...new Set(questions.map((q) => q.topic.trim()).filter(Boolean))]
}

/** The top bar's alert: the server's error, else how many questions need fixing. */
export function builderAlert(serverError: string | null, problemQuestions: number): string {
  if (serverError !== null) return serverError
  if (problemQuestions === 0) return 'Fix the highlighted problem to save.'
  return `Fix the ${problemQuestions === 1 ? 'question' : `${problemQuestions} questions`} marked in the list.`
}
