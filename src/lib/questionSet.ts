import type { GradeLevel, MultipleChoiceQuestion, QuestionSet } from '@/lib/types'

const GRADES: readonly GradeLevel[] = [3, 4, 5]

function fail(message: string): never {
  throw new Error(`Invalid question set: ${message}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseQuestion(value: unknown, index: number): MultipleChoiceQuestion {
  if (!isRecord(value)) fail(`question ${index + 1} is not an object`)
  const { id, prompt, choices, answerIndex } = value
  if (typeof id !== 'string' || !id) fail(`question ${index + 1} has no id`)
  if (typeof prompt !== 'string' || !prompt.trim()) fail(`question ${index + 1} has no prompt`)
  if (!Array.isArray(choices) || choices.length < 2 || choices.length > 4) {
    fail(`question ${index + 1} needs 2–4 choices`)
  }
  if (!choices.every((c): c is string => typeof c === 'string' && c.trim() !== '')) {
    fail(`question ${index + 1} has an empty choice`)
  }
  if (
    typeof answerIndex !== 'number' ||
    !Number.isInteger(answerIndex) ||
    !(answerIndex in choices)
  ) {
    fail(`question ${index + 1} has an answerIndex outside its choices`)
  }
  return { id, prompt, choices, answerIndex }
}

/** Validates JSON from `game_content.question_set` (typed as Json) into a QuestionSet. */
export function parseQuestionSet(value: unknown): QuestionSet {
  if (!isRecord(value)) fail('not an object')
  const { version, title, gradeLevel, questions } = value
  if (version !== 1) fail(`unsupported version ${String(version)}`)
  if (typeof title !== 'string') fail('missing title')
  if (!GRADES.includes(gradeLevel as GradeLevel)) fail('gradeLevel must be 3, 4, or 5')
  if (!Array.isArray(questions) || questions.length === 0) fail('no questions')
  return {
    version,
    title,
    gradeLevel: gradeLevel as GradeLevel,
    questions: questions.map(parseQuestion),
  }
}
