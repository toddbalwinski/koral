import { questionSetIssues } from '@/lib/questionChecks'
import type { QuestionSetIssue } from '@/lib/questionLimits'
import type {
  GameTemplateId,
  PlayableQuestion,
  PlayableQuestionSet,
  Question,
  QuestionSet,
  QuestionType,
} from '@/lib/types'

export { BLANK, IMAGE_PATH, LIMITS, issueKey } from '@/lib/questionLimits'
export type { QuestionSetIssue } from '@/lib/questionLimits'
export { questionSetIssues } from '@/lib/questionChecks'

function describe({ key, message }: QuestionSetIssue): string {
  const question = /^q(\d+)\./.exec(key)
  return question ? `question ${Number(question[1]) + 1}: ${message}` : message
}

function assertValid(value: unknown, requireAnswers: boolean): void {
  const [first] = questionSetIssues(value, { requireAnswers })
  if (first) throw new Error(`Invalid question set: ${describe(first)}`)
}

/** A validated question with only its own type's keys, so nothing else is ever stored or sent. */
function cleanQuestion(q: Question): Question {
  const { id, prompt } = q
  // Kept last, the same order the editor writes, so unchanged questions compare equal.
  const why = {
    ...(q.explanation?.trim() ? { explanation: q.explanation.trim() } : {}),
    ...(q.image
      ? { image: q.image, ...(q.imageAlt?.trim() ? { imageAlt: q.imageAlt.trim() } : {}) }
      : {}),
    ...(q.topic?.trim() ? { topic: q.topic.trim() } : {}),
  }
  switch (q.type) {
    case 'text':
      return { id, type: 'text', prompt, answers: [...q.answers], ...why }
    case 'number':
      return { id, type: 'number', prompt, answer: q.answer, ...why }
    case 'multi':
      return {
        id,
        type: 'multi',
        prompt,
        choices: [...q.choices],
        answerIndexes: [...q.answerIndexes].sort((a, b) => a - b),
        ...why,
      }
    case 'order':
      return { id, type: 'order', prompt, items: [...q.items], ...why }
    case 'match':
      return {
        id,
        type: 'match',
        prompt,
        pairs: q.pairs.map(({ left, right }) => ({ left, right })),
        ...why,
      }
    default:
      return {
        id,
        ...(q.type ? { type: q.type } : {}),
        prompt,
        choices: [...q.choices],
        answerIndex: q.answerIndex,
        ...why,
      }
  }
}

/** What students get: no answer keys. Typed questions have no choices. */
function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * What students get: no answer keys. Typed questions have no choices; put-in-order gets its
 * items shuffled, and matching its lefts in order with the rights shuffled (as get_game_for_play
 * does on the server).
 */
function playableQuestion(q: Question | PlayableQuestion): PlayableQuestion {
  const base = {
    id: q.id,
    ...(q.type ? { type: q.type } : {}),
    prompt: q.prompt,
    ...(q.image ? { image: q.image, ...(q.imageAlt ? { imageAlt: q.imageAlt } : {}) } : {}),
  }
  if ('items' in q) return { ...base, choices: shuffled(q.items) }
  if ('pairs' in q) {
    return {
      ...base,
      lefts: q.pairs.map((p) => p.left),
      choices: shuffled(q.pairs.map((p) => p.right)),
    }
  }
  return {
    ...base,
    choices: 'choices' in q ? [...q.choices] : [],
    ...('lefts' in q && q.lefts ? { lefts: [...q.lefts] } : {}),
    ...('choiceIds' in q && q.choiceIds ? { choiceIds: [...q.choiceIds] } : {}),
  }
}

/** Validates JSON from `game_content.question_set` (typed as Json) into a QuestionSet. */
export function parseQuestionSet(value: unknown): QuestionSet {
  assertValid(value, true)
  const set = value as QuestionSet
  return {
    version: 1,
    title: set.title,
    gradeLevel: set.gradeLevel,
    questions: set.questions.map(cleanQuestion),
  }
}

/** parseQuestionSet, or null when the stored JSON doesn't validate (for lists that should still render). */
export function tryParseQuestionSet(value: unknown): QuestionSet | null {
  try {
    return parseQuestionSet(value)
  } catch {
    return null
  }
}

/**
 * One question on its own (a teacher's saved question), validated like a question set, or null
 * if it doesn't validate (say, saved by an older version of the app).
 */
export function parseSavedQuestion(value: unknown): Question | null {
  return (
    tryParseQuestionSet({ version: 1, title: 'Saved', gradeLevel: 3, questions: [value] })
      ?.questions[0] ?? null
  )
}

/** Validates the answer-free question set returned by `get_game_for_play`. */
export function parsePlayableQuestionSet(value: unknown): PlayableQuestionSet {
  assertValid(value, false)
  const set = value as PlayableQuestionSet
  return {
    version: 1,
    title: set.title,
    gradeLevel: set.gradeLevel,
    questions: set.questions.map(playableQuestion),
  }
}

/** Drops the answer keys, so a teacher preview plays exactly what students get. */
export function toPlayable(questionSet: QuestionSet): PlayableQuestionSet {
  return { ...questionSet, questions: questionSet.questions.map(playableQuestion) }
}

/**
 * Arcade games are built around tapping one choice: multiple choice, true/false, word-bank blanks.
 * Questions with a picture play in the Quiz game too.
 */
export function playsInArcade(
  question: { type?: QuestionType; image?: string },
  template?: GameTemplateId,
): boolean {
  // The canvas games draw text, not pictures.
  if (question.image) return false
  if (question.type === undefined || question.type === 'blank') return true
  // Typed answers go in an HTML panel over the game; Reef Runner never stops moving, so not there.
  return isTypedQuestion(question) && template !== undefined && template !== 'reef-runner'
}

/** A question answered by typing a word or a number. */
export function isTypedQuestion(question: { type?: QuestionType }): boolean {
  return question.type === 'text' || question.type === 'number'
}

/** Whether a game template can play every question in a set (Quiz plays every type). */
export function templateFits(
  template: GameTemplateId,
  questions: readonly { type?: QuestionType; image?: string }[],
): boolean {
  return template === 'quiz' || questions.every((q) => playsInArcade(q, template))
}

export const TRUE_FALSE_CHOICES = ['True', 'False'] as const

/** A true/false question is just a two-choice question with these exact choices. */
export function isTrueFalse(choices: readonly string[]): boolean {
  return choices.length === 2 && choices[0] === 'True' && choices[1] === 'False'
}
