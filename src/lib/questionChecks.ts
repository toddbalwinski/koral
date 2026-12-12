import { answerKey, parseNumber } from '@/lib/grading'
import { GRADE_LEVELS } from '@/lib/types'
import type { GradeLevel, QuestionType } from '@/lib/types'
import { BLANK, IMAGE_PATH, LIMITS, QUESTION_TYPES, isRecord, issueKey } from '@/lib/questionLimits'
import type { QuestionSetIssue } from '@/lib/questionLimits'

// Validation of question sets: every problem, keyed to the field an editor shows it next to.
// `questionSet.ts` re-exports the public parts and parses on top of these rules.

type Add = (key: string, message: string) => void

/** Messages for a list of short texts: blank, too long, repeated. */
type RowMessages = { blank: string; tooLong: string; repeated: string }

/**
 * Each row filled in, at most `LIMITS.choice` characters, and not repeated once normalized
 * (choices compare trimmed and lowercased; answers, items and matches by `answerKey`).
 */
export function distinctTextIssues(
  rows: readonly unknown[],
  q: number,
  add: Add,
  messages: RowMessages,
  normalize: (text: string) => string = answerKey,
): void {
  const seen = new Set<string>()
  rows.forEach((row, r) => {
    const key = issueKey.choice(q, r)
    if (typeof row !== 'string' || !row.trim()) {
      add(key, messages.blank)
    } else if (row.length > LIMITS.choice) {
      add(key, messages.tooLong)
    } else {
      const normalized = normalize(row)
      if (seen.has(normalized)) add(key, messages.repeated)
      seen.add(normalized)
    }
  })
}

/** Ids are required, short, and unique within a set: the server grades by question id. */
function idIssues(id: unknown, q: number, seenIds: Set<string>, add: Add): void {
  if (typeof id !== 'string' || !id || id.length > LIMITS.questionId) {
    add(issueKey.question(q, 'id'), 'This question has no valid id.')
  } else if (seenIds.has(id)) {
    add(issueKey.question(q, 'id'), 'This question has the same id as another question.')
  } else {
    seenIds.add(id)
  }
}

/** The optional extras every question type may carry: picture, explanation, skill. */
function extrasIssues(value: Record<string, unknown>, q: number, add: Add): void {
  const { image, imageAlt, explanation, topic } = value
  if (
    (image !== undefined && (typeof image !== 'string' || !IMAGE_PATH.test(image))) ||
    (imageAlt !== undefined && (typeof imageAlt !== 'string' || imageAlt.length > LIMITS.imageAlt))
  ) {
    add(issueKey.question(q, 'image'), 'This picture is not valid. Remove it and add it again.')
  }
  if (
    explanation !== undefined &&
    (typeof explanation !== 'string' || explanation.length > LIMITS.explanation)
  ) {
    add(
      issueKey.question(q, 'explanation'),
      `Keep the explanation under ${LIMITS.explanation} characters.`,
    )
  }
  if (topic !== undefined && (typeof topic !== 'string' || topic.length > LIMITS.topic)) {
    add(issueKey.question(q, 'topic'), `Keep the skill under ${LIMITS.topic} characters.`)
  }
}

function promptIssues(prompt: unknown, type: unknown, q: number, add: Add): void {
  if (typeof prompt !== 'string' || !prompt.trim()) {
    add(issueKey.question(q, 'prompt'), 'Write the question.')
  } else if (prompt.length > LIMITS.prompt) {
    add(issueKey.question(q, 'prompt'), `Keep the question under ${LIMITS.prompt} characters.`)
  } else if ((type === 'blank' || type === 'text') && !prompt.includes(BLANK)) {
    add(issueKey.question(q, 'prompt'), `Put ${BLANK} where the blank goes.`)
  }
}

/** Typed word or number. Students get them with no choices and no answer. */
function typedIssues(
  value: Record<string, unknown>,
  type: 'text' | 'number',
  q: number,
  requireAnswer: boolean,
  add: Add,
): void {
  if (!requireAnswer) {
    if (!Array.isArray(value.choices) || value.choices.length > 0) {
      add(issueKey.question(q, 'choices'), 'This question is not valid.')
    }
    return
  }
  if (type === 'number') {
    const { answer } = value
    if (typeof answer !== 'string' || answer.length > LIMITS.number || !parseNumber(answer)) {
      add(issueKey.choice(q, 0), 'Write a number, like 12, 0.5 or 3/4.')
    }
    return
  }
  textAnswerIssues(value.answers, q, add)
}

function textAnswerIssues(answers: unknown, q: number, add: Add): void {
  if (!Array.isArray(answers) || answers.length < 1 || answers.length > LIMITS.maxAnswers) {
    add(issueKey.question(q, 'answer'), `Give 1–${LIMITS.maxAnswers} accepted answers.`)
    return
  }
  distinctTextIssues(answers, q, add, {
    blank: 'Fill in this answer or remove it.',
    tooLong: `Keep answers under ${LIMITS.choice} characters.`,
    repeated: 'Two answers are the same.',
  })
}

/** Multiple choice, true/false, word-bank blank and pick-all: 2-4 distinct choices and the key. */
function choiceIssues(
  value: Record<string, unknown>,
  type: unknown,
  q: number,
  requireAnswer: boolean,
  add: Add,
): void {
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
    return
  }
  distinctTextIssues(
    choices,
    q,
    add,
    {
      blank: 'Fill in this choice or remove it.',
      tooLong: `Keep choices under ${LIMITS.choice} characters.`,
      repeated: 'Two choices are the same.',
    },
    // Exact text: choices are graded by position, and a capitalization question's choices differ
    // only in their capitals ("Richmond" / "richmond").
    (choice) => choice.trim(),
  )
  if (requireAnswer) answerKeyIssues(value, type, choices, q, add)
}

function answerKeyIssues(
  value: Record<string, unknown>,
  type: unknown,
  choices: unknown[],
  q: number,
  add: Add,
): void {
  if (type === 'multi') {
    const picks = value.answerIndexes
    const valid =
      Array.isArray(picks) &&
      picks.length > 0 &&
      new Set(picks).size === picks.length &&
      picks.every((i) => typeof i === 'number' && Number.isInteger(i) && i in choices)
    if (!valid) add(issueKey.question(q, 'answer'), 'Check every right answer.')
    return
  }
  const { answerIndex } = value
  if (
    typeof answerIndex !== 'number' ||
    !Number.isInteger(answerIndex) ||
    !(answerIndex in choices)
  ) {
    add(issueKey.question(q, 'answer'), 'Mark the correct answer.')
  }
}

/** Put in order and matching: 2-6 items, or 2-5 pairs, none blank or repeated. */
function listIssues(
  value: Record<string, unknown>,
  type: 'order' | 'match',
  q: number,
  requireAnswer: boolean,
  add: Add,
): void {
  const max = type === 'order' ? LIMITS.maxItems : LIMITS.maxPairs
  const okLength = (list: unknown): list is unknown[] => hasLength(list, max)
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
    distinctTextIssues(value.items, q, add, rowMessages('item'))
    return
  }
  pairIssues(value.pairs, max, q, add)
}

/** Matching: 2-5 pairs, each side filled in and not repeated. */
function pairIssues(pairs: unknown, max: number, q: number, add: Add): void {
  if (!hasLength(pairs, max) || !pairs.every(isRecord)) {
    add(issueKey.question(q, 'choices'), `Give 2–${max} pairs to match.`)
    return
  }
  distinctTextIssues(
    pairs.map((p) => p.left),
    q,
    add,
    rowMessages('left item'),
  )
  distinctTextIssues(
    pairs.map((p) => p.right),
    q,
    add,
    {
      blank: 'Fill in what this matches with.',
      tooLong: `Keep each match under ${LIMITS.choice} characters.`,
      repeated: 'Two matches are the same.',
    },
  )
}

/** A list of 2 to `max` entries. */
function hasLength(list: unknown, max: number): list is unknown[] {
  return Array.isArray(list) && list.length >= 2 && list.length <= max
}

function rowMessages(what: string): RowMessages {
  return {
    blank: `Fill in this ${what} or remove it.`,
    tooLong: `Keep each ${what} under ${LIMITS.choice} characters.`,
    repeated: `Two ${what}s are the same.`,
  }
}

function questionIssues(
  value: unknown,
  q: number,
  requireAnswer: boolean,
  seenIds: Set<string>,
): QuestionSetIssue[] {
  const issues: QuestionSetIssue[] = []
  const add: Add = (key, message) => issues.push({ key, message })
  if (!isRecord(value)) {
    add(issueKey.question(q, 'prompt'), 'This question is not valid.')
    return issues
  }
  const { type } = value
  idIssues(value.id, q, seenIds, add)
  extrasIssues(value, q, add)
  if (type !== undefined && !QUESTION_TYPES.includes(type as QuestionType)) {
    add(issueKey.question(q, 'prompt'), "This question type isn't supported.")
    return issues
  }
  promptIssues(value.prompt, type, q, add)
  if (type === 'order' || type === 'match') listIssues(value, type, q, requireAnswer, add)
  else if (type === 'text' || type === 'number') typedIssues(value, type, q, requireAnswer, add)
  else choiceIssues(value, type, q, requireAnswer, add)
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
  const issues = setFieldIssues(value)
  const { questions } = value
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

/** Version, title and grade. */
function setFieldIssues(value: Record<string, unknown>): QuestionSetIssue[] {
  const issues: QuestionSetIssue[] = []
  const { version, title, gradeLevel } = value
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
  if (!GRADE_LEVELS.includes(gradeLevel as GradeLevel)) {
    issues.push({ key: issueKey.gradeLevel, message: 'Pick a grade from 3 to 7.' })
  }
  return issues
}
