import type {
  GradeLevel,
  MultipleChoiceQuestion,
  PlayableQuestion,
  PlayableQuestionSet,
  QuestionSet,
} from '@/lib/types'

const GRADES: readonly GradeLevel[] = [3, 4, 5]

function fail(message: string): never {
  throw new Error(`Invalid question set: ${message}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parsePlayableQuestion(value: unknown, index: number): PlayableQuestion {
  if (!isRecord(value)) fail(`question ${index + 1} is not an object`)
  const { id, prompt, choices } = value
  if (typeof id !== 'string' || !id) fail(`question ${index + 1} has no id`)
  if (typeof prompt !== 'string' || !prompt.trim()) fail(`question ${index + 1} has no prompt`)
  if (!Array.isArray(choices) || choices.length < 2 || choices.length > 4) {
    fail(`question ${index + 1} needs 2–4 choices`)
  }
  if (!choices.every((c): c is string => typeof c === 'string' && c.trim() !== '')) {
    fail(`question ${index + 1} has an empty choice`)
  }
  return { id, prompt, choices }
}

function parseQuestion(value: unknown, index: number): MultipleChoiceQuestion {
  const question = parsePlayableQuestion(value, index)
  const { answerIndex } = value as Record<string, unknown>
  if (
    typeof answerIndex !== 'number' ||
    !Number.isInteger(answerIndex) ||
    !(answerIndex in question.choices)
  ) {
    fail(`question ${index + 1} has an answerIndex outside its choices`)
  }
  return { ...question, answerIndex }
}

function parseSet<Q extends PlayableQuestion>(
  value: unknown,
  parseItem: (value: unknown, index: number) => Q,
): Omit<QuestionSet, 'questions'> & { questions: Q[] } {
  if (!isRecord(value)) fail('not an object')
  const { version, title, gradeLevel, questions } = value
  if (version !== 1) fail(`unsupported version ${String(version)}`)
  if (typeof title !== 'string') fail('missing title')
  if (!GRADES.includes(gradeLevel as GradeLevel)) fail('gradeLevel must be 3, 4, or 5')
  if (!Array.isArray(questions) || questions.length === 0) fail('no questions')
  const parsed = questions.map(parseItem)
  // The server grades by question id, so ids must be unique within a set.
  if (new Set(parsed.map((q) => q.id)).size !== parsed.length) fail('question ids must be unique')
  return { version, title, gradeLevel: gradeLevel as GradeLevel, questions: parsed }
}

/** Validates JSON from `game_content.question_set` (typed as Json) into a QuestionSet. */
export function parseQuestionSet(value: unknown): QuestionSet {
  return parseSet(value, parseQuestion)
}

/** Validates the answer-free question set returned by `get_game_for_play`. */
export function parsePlayableQuestionSet(value: unknown): PlayableQuestionSet {
  return parseSet(value, parsePlayableQuestion)
}

/** Drops the answer key, so a teacher preview plays exactly what students get. */
export function toPlayable(questionSet: QuestionSet): PlayableQuestionSet {
  return {
    ...questionSet,
    questions: questionSet.questions.map(({ id, prompt, choices }) => ({ id, prompt, choices })),
  }
}
