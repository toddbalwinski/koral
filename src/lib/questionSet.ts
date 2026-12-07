import { answerKey, parseNumber } from '@/lib/grading'
import { GRADE_LEVELS } from '@/lib/types'
import type {
  GameTemplateId,
  GradeLevel,
  PlayableQuestion,
  PlayableQuestionSet,
  Question,
  QuestionSet,
  QuestionType,
} from '@/lib/types'

const QUESTION_TYPES: readonly QuestionType[] = [
  'blank',
  'text',
  'number',
  'multi',
  'order',
  'match',
]

const GRADES = GRADE_LEVELS

// Keep in sync with the checks in supabase/migrations (title, question_id).
export const LIMITS = {
  title: 120,
  questionId: 100,
  prompt: 200,
  choice: 60,
  minChoices: 2,
  maxChoices: 4,
  /** Accepted answers for a typed blank. */
  maxAnswers: 5,
  /** Characters in a typed number answer. */
  number: 20,
  explanation: 300,
  imageAlt: 150,
  topic: 40,
  /** Items in a put-in-order question. */
  maxItems: 6,
  /** Pairs in a matching question. */
  maxPairs: 5,
} as const

/** A question picture's path in the question-images bucket: "<teacher id>/<uuid>.<ext>". */
export const IMAGE_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpe?g|gif|webp)$/

/** Where a typed blank's prompt shows the gap. */
export const BLANK = '___'

/**
 * Where a problem is, so an editor can show it next to the right field:
 * `title`, `gradeLevel`, `questions`, or `q<i>.prompt`, `q<i>.choices`,
 * `q<i>.answer`, `q<i>.id`, `q<i>.choice<j>` (zero-based indexes).
 */
export const issueKey = {
  title: 'title',
  gradeLevel: 'gradeLevel',
  questions: 'questions',
  question: (
    q: number,
    field: 'prompt' | 'choices' | 'answer' | 'id' | 'explanation' | 'image' | 'topic',
  ) => `q${q}.${field}`,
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
  const { id, prompt, type } = value

  if (typeof id !== 'string' || !id || id.length > LIMITS.questionId) {
    add(issueKey.question(q, 'id'), 'This question has no valid id.')
  } else if (seenIds.has(id)) {
    // The server grades by question id, so ids must be unique within a set.
    add(issueKey.question(q, 'id'), 'This question has the same id as another question.')
  } else {
    seenIds.add(id)
  }

  const { image, imageAlt } = value
  if (
    (image !== undefined && (typeof image !== 'string' || !IMAGE_PATH.test(image))) ||
    (imageAlt !== undefined && (typeof imageAlt !== 'string' || imageAlt.length > LIMITS.imageAlt))
  ) {
    add(issueKey.question(q, 'image'), 'This picture is not valid. Remove it and add it again.')
  }

  const { explanation } = value
  if (
    explanation !== undefined &&
    (typeof explanation !== 'string' || explanation.length > LIMITS.explanation)
  ) {
    add(
      issueKey.question(q, 'explanation'),
      `Keep the explanation under ${LIMITS.explanation} characters.`,
    )
  }

  const { topic } = value
  if (topic !== undefined && (typeof topic !== 'string' || topic.length > LIMITS.topic)) {
    add(issueKey.question(q, 'topic'), `Keep the skill under ${LIMITS.topic} characters.`)
  }

  if (type !== undefined && !QUESTION_TYPES.includes(type as QuestionType)) {
    add(issueKey.question(q, 'prompt'), "This question type isn't supported.")
    return issues
  }

  if (typeof prompt !== 'string' || !prompt.trim()) {
    add(issueKey.question(q, 'prompt'), 'Write the question.')
  } else if (prompt.length > LIMITS.prompt) {
    add(issueKey.question(q, 'prompt'), `Keep the question under ${LIMITS.prompt} characters.`)
  } else if ((type === 'blank' || type === 'text') && !prompt.includes(BLANK)) {
    add(issueKey.question(q, 'prompt'), `Put ${BLANK} where the blank goes.`)
  }

  if (type === 'order' || type === 'match') {
    listIssues(value, type, q, requireAnswer, add)
    return issues
  }

  if (type === 'text' || type === 'number') {
    if (!requireAnswer) {
      // Students get typed questions with no choices and no answer.
      if (!Array.isArray(value.choices) || value.choices.length > 0) {
        add(issueKey.question(q, 'choices'), 'This question is not valid.')
      }
      return issues
    }
    if (type === 'number') {
      const { answer } = value
      if (typeof answer !== 'string' || answer.length > LIMITS.number || !parseNumber(answer)) {
        add(issueKey.choice(q, 0), 'Write a number, like 12, 0.5 or 3/4.')
      }
      return issues
    }
    textAnswerIssues(value.answers, q, add)
    return issues
  }

  const { choices } = value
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

  if (!requireAnswer) return issues
  if (type === 'multi') {
    const picks = value.answerIndexes
    const valid =
      Array.isArray(picks) &&
      picks.length > 0 &&
      new Set(picks).size === picks.length &&
      picks.every((i) => typeof i === 'number' && Number.isInteger(i) && i in choices)
    if (!valid) add(issueKey.question(q, 'answer'), 'Check every right answer.')
  } else {
    const { answerIndex } = value
    if (
      typeof answerIndex !== 'number' ||
      !Number.isInteger(answerIndex) ||
      !(answerIndex in choices)
    ) {
      add(issueKey.question(q, 'answer'), 'Mark the correct answer.')
    }
  }
  return issues
}

/** Rows of text: each filled in, short enough, and not repeated. */
function rowIssues(
  rows: unknown[],
  q: number,
  add: (key: string, message: string) => void,
  what: string,
): void {
  const seen = new Set<string>()
  rows.forEach((row, r) => {
    const key = issueKey.choice(q, r)
    if (typeof row !== 'string' || !row.trim()) {
      add(key, `Fill in this ${what} or remove it.`)
    } else if (row.length > LIMITS.choice) {
      add(key, `Keep each ${what} under ${LIMITS.choice} characters.`)
    } else {
      if (seen.has(answerKey(row))) add(key, `Two ${what}s are the same.`)
      seen.add(answerKey(row))
    }
  })
}

/** Put in order and matching: 2-6 items, or 2-5 pairs, none blank or repeated. */
function listIssues(
  value: Record<string, unknown>,
  type: 'order' | 'match',
  q: number,
  requireAnswer: boolean,
  add: (key: string, message: string) => void,
): void {
  const max = type === 'order' ? LIMITS.maxItems : LIMITS.maxPairs
  const what = type === 'order' ? 'item' : 'pair'
  const okLength = (list: unknown): list is unknown[] =>
    Array.isArray(list) && list.length >= 2 && list.length <= max
  if (!requireAnswer) {
    // Students get the items (or the right-hand items) shuffled, and for matching the lefts.
    const lefts = value.lefts
    if (
      !okLength(value.choices) ||
      (type === 'match' && (!okLength(lefts) || lefts.length !== value.choices.length))
    ) {
      add(issueKey.question(q, 'choices'), 'This question is not valid.')
    }
    return
  }
  if (type === 'order') {
    if (!okLength(value.items)) {
      add(issueKey.question(q, 'choices'), `Give 2–${max} items to put in order.`)
      return
    }
    rowIssues(value.items, q, add, what)
    return
  }
  const pairs = value.pairs
  if (!okLength(pairs) || !pairs.every(isRecord)) {
    add(issueKey.question(q, 'choices'), `Give 2–${max} pairs to match.`)
    return
  }
  rowIssues(
    pairs.map((p) => p.left),
    q,
    add,
    'left item',
  )
  const rights = pairs.map((p) => p.right)
  const seen = new Set<string>()
  rights.forEach((right, r) => {
    if (typeof right !== 'string' || !right.trim()) {
      add(issueKey.choice(q, r), 'Fill in what this matches with.')
    } else if (right.length > LIMITS.choice) {
      add(issueKey.choice(q, r), `Keep each match under ${LIMITS.choice} characters.`)
    } else {
      if (seen.has(answerKey(right))) add(issueKey.choice(q, r), 'Two matches are the same.')
      seen.add(answerKey(right))
    }
  })
}

function textAnswerIssues(
  answers: unknown,
  q: number,
  add: (key: string, message: string) => void,
): void {
  if (!Array.isArray(answers) || answers.length < 1 || answers.length > LIMITS.maxAnswers) {
    add(issueKey.question(q, 'answer'), `Give 1–${LIMITS.maxAnswers} accepted answers.`)
    return
  }
  const seen = new Set<string>()
  answers.forEach((answer: unknown, a) => {
    const key = issueKey.choice(q, a)
    if (typeof answer !== 'string' || !answer.trim()) {
      add(key, 'Fill in this answer or remove it.')
    } else if (answer.length > LIMITS.choice) {
      add(key, `Keep answers under ${LIMITS.choice} characters.`)
    } else {
      if (seen.has(answerKey(answer))) add(key, 'Two answers are the same.')
      seen.add(answerKey(answer))
    }
  })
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
    issues.push({ key: issueKey.gradeLevel, message: 'Pick a grade from 3 to 7.' })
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
