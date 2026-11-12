import { isTrueFalse } from '@/lib/questionSet'
import type { AnswerResult, AnswerSubmission, PlayableQuestionSet } from '@/lib/types'

export type ShuffleOptions = { questions: boolean; choices: boolean }

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Shuffles question and/or choice order for one round. The server grades by original
 * choice index, so `grade` wraps a grader: it maps the tapped (shuffled) index back to
 * the original before grading, and maps the result's indexes forward again.
 */
export function shuffleRound(
  questionSet: PlayableQuestionSet,
  options: ShuffleOptions,
  random: () => number = Math.random,
) {
  // order[questionId][shownIndex] = original index (through choiceIds when a choice was taken away)
  const order = new Map<string, number[]>()
  const questions = questionSet.questions.map((q) => {
    const indexes = q.choices.map((_, i) => i)
    // True/False keeps its natural order.
    const perm = options.choices && !isTrueFalse(q.choices) ? shuffled(indexes, random) : indexes
    order.set(
      q.id,
      perm.map((i) => q.choiceIds?.[i] ?? i),
    )
    return { ...q, choices: perm.map((i) => q.choices[i]) }
  })
  const shuffledSet: PlayableQuestionSet = {
    ...questionSet,
    questions: options.questions ? shuffled(questions, random) : questions,
  }

  const toShuffled = (questionId: string, original: number | null) =>
    original === null ? null : (order.get(questionId)?.indexOf(original) ?? original)

  function wrapGrade(grade: (a: AnswerSubmission) => Promise<AnswerResult>) {
    return async (answer: AnswerSubmission): Promise<AnswerResult> => {
      const perm = order.get(answer.questionId)
      const toOriginal = (shown: number) => perm?.[shown] ?? shown
      const result = await grade({
        ...answer,
        ...(answer.choiceIndex !== undefined && { choiceIndex: toOriginal(answer.choiceIndex) }),
        ...(answer.choiceIndexes && { choiceIndexes: answer.choiceIndexes.map(toOriginal) }),
      })
      return {
        ...result,
        chosenIndex: toShuffled(result.questionId, result.chosenIndex) ?? result.chosenIndex,
        correctIndex: toShuffled(result.questionId, result.correctIndex),
        ...(result.correctIndexes && {
          correctIndexes: result.correctIndexes.map((i) => toShuffled(result.questionId, i)!),
        }),
      }
    }
  }

  return { questionSet: shuffledSet, wrapGrade }
}
