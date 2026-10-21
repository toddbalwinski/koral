import type {
  GradeLevel,
  MultipleChoiceQuestion,
  PlayableQuestion,
  PlayableQuestionSet,
  QuestionSet,
} from '@/lib/types'

const GRADES: readonly GradeLevel[] = [3, 4, 5]

// Keep in sync with the checks in supabase/migrations (title, question_id).
export const LIMITS = {
  title: 120,
  questionId: 100,
  prompt: 200,
  choice: 60,
  minChoices: 2,
  maxChoices: 4,
} as const

/**
 * Where a problem is, so an editor can show it next to the right field:
 * `title`, `gradeLevel`, `questions`, or `q<i>.prompt`, `q<i>.choices`,
 * `q<i>.answer`, `q<i>.id`, `q<i>.choice<j>` (zero-based indexes).
 */
export const issueKey = {
  title: 'title',
  gradeLevel: 'gradeLevel',
  questions: 'questions',
  question: (q: number, field: 'prompt' | 'choices' | 'answer' | 'id') => `q${q}.${field}`,
  choice: (q: number, c: number) => `q${q}.choice${c}`,
} as const

export type QuestionSetIssue = {
  key: string
  /** Human-readable, written for teachers. */
  message: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function questionIssues(
  value: unknown,
  q: number,
  requireAnswer: boolean,
  seenIds: Set<string>,
): QuestionSetIssue[] {
  const issues: QuestionSetIssue[] = []
  const add = (key: string, message: string) => issues.push({ key, message })

  if (!isRecord(value)) {
    add(issueKey.question(q, 'prompt'), 'This question is not valid.')
    return issues
  }
  const { id, prompt, choices, answerIndex } = value

  if (typeof id !== 'string' || !id || id.length > LIMITS.questionId) {
    add(issueKey.question(q, 'id'), 'This question has no valid id.')
  } else if (seenIds.has(id)) {
    // The server grades by question id, so ids must be unique within a set.
    add(issueKey.question(q, 'id'), 'This question has the same id as another question.')
  } else {
    seenIds.add(id)
  }

  if (typeof prompt !== 'string' || !prompt.trim()) {
    add(issueKey.question(q, 'prompt'), 'Write the question.')
  } else if (prompt.length > LIMITS.prompt) {
    add(issueKey.question(q, 'prompt'), `Keep the question under ${LIMITS.prompt} characters.`)
  }

  if (
    !Array.isArray(choices) ||
    choices.length < LIMITS.minChoices ||
    choices.length > LIMITS.maxChoices
  ) {
    add(
      issueKey.question(q, 'choices'),
      `Give ${LIMITS.minChoices}–${LIMITS.maxChoices} answer choices.`,
    )
    return issues
  }

  const seenChoices = new Set<string>()
  choices.forEach((choice: unknown, c) => {
    const key = issueKey.choice(q, c)
    if (typeof choice !== 'string' || !choice.trim()) {
      add(key, 'Fill in this choice or remove it.')
    } else if (choice.length > LIMITS.choice) {
      add(key, `Keep choices under ${LIMITS.choice} characters.`)
    } else {
      const normalized = choice.trim().toLowerCase()
      if (seenChoices.has(normalized)) add(key, 'Two choices are the same.')
      seenChoices.add(normalized)
    }
  })

  if (
    requireAnswer &&
    (typeof answerIndex !== 'number' || !Number.isInteger(answerIndex) || !(answerIndex in choices))
  ) {
    add(issueKey.question(q, 'answer'), 'Mark the correct answer.')
  }
  return issues
}

/**
 * Every problem with a question set, in field order. Empty means it is valid.
 * `parseQuestionSet` uses the same rules, so passing here means it will parse.
 */
export function questionSetIssues(
  value: unknown,
  { requireAnswers = true }: { requireAnswers?: boolean } = {},
): QuestionSetIssue[] {
  if (!isRecord(value)) return [{ key: issueKey.questions, message: 'Not a question set.' }]
  const issues: QuestionSetIssue[] = []
  const { version, title, gradeLevel, questions } = value

  if (version !== 1) {
    issues.push({ key: issueKey.questions, message: `Unsupported version ${String(version)}.` })
  }
  if (typeof title !== 'string' || !title.trim()) {
    issues.push({ key: issueKey.title, message: 'Give the question set a title.' })
  } else if (title.length > LIMITS.title) {
    issues.push({
      key: issueKey.title,
      message: `Keep the title under ${LIMITS.title} characters.`,
    })
  }
  if (!GRADES.includes(gradeLevel as GradeLevel)) {
    issues.push({ key: issueKey.gradeLevel, message: 'Pick grade 3, 4, or 5.' })
  }
  if (!Array.isArray(questions) || questions.length === 0) {
    issues.push({ key: issueKey.questions, message: 'Add at least one question.' })
    return issues
  }

  const seenIds = new Set<string>()
  questions.forEach((question: unknown, q) => {
    issues.push(...questionIssues(question, q, requireAnswers, seenIds))
  })
  return issues
}

function describe({ key, message }: QuestionSetIssue): string {
  const question = /^q(\d+)\./.exec(key)
  return question ? `question ${Number(question[1]) + 1}: ${message}` : message
}

function assertValid(value: unknown, requireAnswers: boolean): void {
  const [first] = questionSetIssues(value, { requireAnswers })
  if (first) throw new Error(`Invalid question set: ${describe(first)}`)
}

function pickQuestion({ id, prompt, choices }: PlayableQuestion): PlayableQuestion {
  return { id, prompt, choices: [...choices] }
}

/** Validates JSON from `game_content.question_set` (typed as Json) into a QuestionSet. */
export function parseQuestionSet(value: unknown): QuestionSet {
  assertValid(value, true)
  const set = value as QuestionSet
  return {
    version: 1,
    title: set.title,
    gradeLevel: set.gradeLevel,
    questions: set.questions.map((q): MultipleChoiceQuestion => ({
      ...pickQuestion(q),
      answerIndex: q.answerIndex,
    })),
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

/** Validates the answer-free question set returned by `get_game_for_play`. */
export function parsePlayableQuestionSet(value: unknown): PlayableQuestionSet {
  assertValid(value, false)
  const set = value as PlayableQuestionSet
  return {
    version: 1,
    title: set.title,
    gradeLevel: set.gradeLevel,
    questions: set.questions.map(pickQuestion),
  }
}

/** Drops the answer key, so a teacher preview plays exactly what students get. */
export function toPlayable(questionSet: QuestionSet): PlayableQuestionSet {
  return { ...questionSet, questions: questionSet.questions.map(pickQuestion) }
}

export const TRUE_FALSE_CHOICES = ['True', 'False'] as const

/** A true/false question is just a two-choice question with these exact choices. */
export function isTrueFalse(choices: readonly string[]): boolean {
  return choices.length === 2 && choices[0] === 'True' && choices[1] === 'False'
}
