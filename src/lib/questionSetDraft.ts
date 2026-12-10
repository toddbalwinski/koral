import { parseNumber } from '@/lib/grading'
import { NO_LABELS } from '@/lib/labels'
import type { Labels } from '@/lib/labels'

import {
  BLANK,
  isTrueFalse,
  LIMITS,
  parseSavedQuestion,
  TRUE_FALSE_CHOICES,
} from '@/lib/questionSet'
import type { BankQuestion } from '@/lib/questionBank'
import type { GradeLevel, Question, QuestionSet, QuestionType } from '@/lib/types'

// Editor state for a question set. Unlike a QuestionSet it may be incomplete:
// blank fields, no correct answer marked yet.

/** 'choice' is plain multiple choice (and true/false), stored with no type. */
export type DraftType = 'choice' | QuestionType

export type DraftQuestion = {
  /** Stable key for React and element ids; never saved. */
  key: string
  type: DraftType
  prompt: string
  /**
   * The editor's answer rows: the choices (choice, blank, multi), the accepted answers
   * (text), or the one number (number).
   */
  choices: string[]
  /** The right choice (choice, blank). */
  answerIndex: number | null
  /** The right choices (multi). */
  answerIndexes: number[]
  /** 'match' only: what each row (in `choices`) matches with, by row. */
  matches: string[]
  /** Why the right answer is right (optional; shown after a wrong answer). */
  explanation: string
  /** A picture's path in the question-images bucket, or '' for none. */
  image: string
  /** What the picture shows, for screen readers. */
  imageAlt: string
  /** The skill it practices (optional), for the skills view. */
  topic: string
  /** The saved question this was loaded from. Its id is kept only while nothing changes. */
  original: Question | null
  /** Drafted by AI from a worksheet (kept when the teacher edits it), so a saved copy says so. */
  aiDrafted?: boolean
}

export type QuestionSetDraft = Labels & {
  title: string
  gradeLevel: GradeLevel
  questions: DraftQuestion[]
}

/** What a draft turns into. Validate with questionSetIssues() / parseQuestionSet(). */
export type QuestionSetCandidate = Omit<QuestionSet, 'questions'> & {
  questions: ({ id: string } & Record<string, unknown>)[]
}

let lastKey = 0
function newKey(): string {
  lastKey += 1
  return `q${lastKey}`
}

export function emptyQuestion(): DraftQuestion {
  return {
    key: newKey(),
    type: 'choice',
    prompt: '',
    choices: Array.from({ length: LIMITS.minChoices }, () => ''),
    answerIndex: null,
    answerIndexes: [],
    matches: [],
    explanation: '',
    image: '',
    imageAlt: '',
    topic: '',
    original: null,
  }
}

/** A blank true/false question: two fixed choices, answer not picked yet. */
export function emptyTrueFalseQuestion(): DraftQuestion {
  return { ...emptyQuestion(), choices: [...TRUE_FALSE_CHOICES] }
}

/** Turns a question into true/false, keeping the answer only if it still points at a choice. */
export function toTrueFalse(question: DraftQuestion): DraftQuestion {
  const answer = question.answerIndex
  return {
    ...question,
    type: 'choice',
    choices: [...TRUE_FALSE_CHOICES],
    answerIndex: answer === 0 || answer === 1 ? answer : null,
    answerIndexes: [],
  }
}

/**
 * Switches a question's type, keeping what still fits: the prompt always, the rows as
 * choices or accepted answers, and a single right choice as the first pick-all answer.
 */
export function withType(question: DraftQuestion, type: DraftType): DraftQuestion {
  const typed = question.choices.filter((c) => c.trim() !== '')
  const rows = (min: number, max: number) => {
    const kept = (typed.length ? typed : question.choices).slice(0, max)
    while (kept.length < min) kept.push('')
    return kept
  }
  // Answer indexes stay valid only if no row was dropped.
  const sameRows = typed.length === question.choices.length
  switch (type) {
    case 'order':
      return {
        ...question,
        type,
        choices: rows(2, LIMITS.maxItems),
        answerIndex: null,
        answerIndexes: [],
      }
    case 'match': {
      const lefts = rows(2, LIMITS.maxPairs)
      return {
        ...question,
        type,
        choices: lefts,
        matches: lefts.map((_, i) => question.matches[i] ?? ''),
        answerIndex: null,
        answerIndexes: [],
      }
    }
    case 'text':
      return {
        ...question,
        type,
        choices: rows(1, LIMITS.maxAnswers),
        answerIndex: null,
        answerIndexes: [],
      }
    case 'number':
      return { ...question, type, choices: rows(1, 1), answerIndex: null, answerIndexes: [] }
    case 'multi':
      return {
        ...question,
        type,
        choices: rows(LIMITS.minChoices, LIMITS.maxChoices),
        answerIndex: null,
        answerIndexes:
          question.type === 'multi'
            ? question.answerIndexes
            : sameRows && question.answerIndex !== null
              ? [question.answerIndex]
              : [],
      }
    default:
      return {
        ...question,
        type,
        choices: rows(LIMITS.minChoices, LIMITS.maxChoices),
        answerIndex:
          question.type === 'choice' || question.type === 'blank'
            ? question.answerIndex
            : question.type === 'multi' && sameRows && question.answerIndexes.length === 1
              ? question.answerIndexes[0]
              : null,
        answerIndexes: [],
      }
  }
}

export function emptyDraft(gradeLevel: GradeLevel): QuestionSetDraft {
  return { title: '', gradeLevel, ...NO_LABELS, questions: [emptyQuestion()] }
}

function draftQuestion(q: Question, copy: boolean): DraftQuestion {
  const base = {
    key: newKey(),
    matches: [] as string[],
    prompt: q.prompt,
    explanation: q.explanation ?? '',
    image: q.image ?? '',
    imageAlt: q.imageAlt ?? '',
    topic: q.topic ?? '',
    answerIndex: null,
    answerIndexes: [],
    original: copy ? null : q,
  }
  switch (q.type) {
    case 'order':
      return { ...base, type: 'order', choices: [...q.items] }
    case 'match':
      return {
        ...base,
        type: 'match',
        choices: q.pairs.map((p) => p.left),
        matches: q.pairs.map((p) => p.right),
      }
    case 'text':
      return { ...base, type: 'text', choices: [...q.answers] }
    case 'number':
      return { ...base, type: 'number', choices: [q.answer] }
    case 'multi':
      return {
        ...base,
        type: 'multi',
        choices: [...q.choices],
        answerIndexes: [...q.answerIndexes],
      }
    default:
      return {
        ...base,
        type: q.type ?? 'choice',
        choices: [...q.choices],
        answerIndex: q.answerIndex,
      }
  }
}

/**
 * Loads a question set into the editor. `copy` (for samples) forgets the original
 * questions, so every question gets a new id when saved.
 */
export function draftFrom(
  questionSet: QuestionSet,
  { copy, labels = NO_LABELS }: { copy: boolean; labels?: Labels },
): QuestionSetDraft {
  return {
    title: questionSet.title,
    gradeLevel: questionSet.gradeLevel,
    subject: labels.subject,
    tags: [...labels.tags],
    questions: questionSet.questions.map((q) => draftQuestion(q, copy)),
  }
}

/** True once the teacher has typed anything, so replacing the draft would lose work. */
export function hasContent(draft: QuestionSetDraft): boolean {
  return (
    draft.title.trim() !== '' ||
    draft.questions.some((q) => q.prompt.trim() !== '' || q.choices.some((c) => c.trim() !== ''))
  )
}

/**
 * One question as it would be saved, given its id. Keys are in the same order as
 * parseQuestionSet() writes them, so an unchanged question serializes the same.
 */
function candidateQuestion(q: DraftQuestion, id: string): { id: string } & Record<string, unknown> {
  const prompt = q.prompt.trim()
  const rows = q.choices.map((c) => c.trim())
  // Last, the same order parseQuestionSet() writes, so an unchanged question compares equal.
  const why = {
    ...(q.explanation.trim() ? { explanation: q.explanation.trim() } : {}),
    ...(q.image
      ? { image: q.image, ...(q.imageAlt.trim() ? { imageAlt: q.imageAlt.trim() } : {}) }
      : {}),
    ...(q.topic.trim() ? { topic: q.topic.trim() } : {}),
  }
  switch (q.type) {
    case 'order':
      return { id, type: 'order', prompt, items: rows, ...why }
    case 'match':
      return {
        id,
        type: 'match',
        prompt,
        pairs: rows.map((left, i) => ({ left, right: (q.matches[i] ?? '').trim() })),
        ...why,
      }
    case 'text':
      return { id, type: 'text', prompt, answers: rows.filter((r) => r !== ''), ...why }
    case 'number':
      return { id, type: 'number', prompt, answer: rows[0] ?? '', ...why }
    case 'multi':
      return {
        id,
        type: 'multi',
        prompt,
        choices: rows,
        answerIndexes: [...q.answerIndexes].sort((a, b) => a - b),
        ...why,
      }
    case 'blank':
      return { id, type: 'blank', prompt, choices: rows, answerIndex: q.answerIndex, ...why }
    default:
      return { id, prompt, choices: rows, answerIndex: q.answerIndex, ...why }
  }
}

/**
 * Trims the draft into question-set JSON. A question keeps its saved id only if it
 * is unchanged; otherwise it gets a new id, so results for an edited question start
 * fresh instead of mixing two versions of it.
 */
export function draftToCandidate(draft: QuestionSetDraft): QuestionSetCandidate {
  return {
    version: 1,
    title: draft.title.trim(),
    gradeLevel: draft.gradeLevel,
    questions: draft.questions.map((q) => {
      const kept = q.original && candidateQuestion(q, q.original.id)
      return kept && JSON.stringify(kept) === JSON.stringify(q.original)
        ? kept
        : candidateQuestion(q, crypto.randomUUID())
    }),
  }
}

/** True when a draft question has nothing typed in it yet. */
function isBlank(q: DraftQuestion): boolean {
  return q.prompt.trim() === '' && q.choices.every((c) => c.trim() === '')
}

/**
 * Adds question-bank questions to a draft as ordinary editable questions (copies, so the
 * set stays the teacher's own). Blank starter questions are dropped, and a question whose
 * prompt is already in the draft is skipped.
 */
export function addBankQuestions(
  draft: QuestionSetDraft,
  bank: readonly BankQuestion[],
): QuestionSetDraft {
  return appendQuestions(
    draft,
    bank.map((b) => ({
      key: newKey(),
      // A typed-number bank question keeps its answer as the one row.
      type: b.answer !== null ? 'number' : 'choice',
      prompt: b.prompt,
      choices: b.answer !== null ? [b.answer] : [...b.choices],
      answerIndex: b.answer !== null ? null : b.answerIndex,
      answerIndexes: [],
      matches: [],
      explanation: '',
      image: '',
      imageAlt: '',
      // Bank questions bring their topic, so the skills view works from day one.
      topic: b.topic,
      original: null,
    })),
  )
}

/** An editable copy of a question (e.g. one drafted from a worksheet), with a new id when saved. */
export function draftQuestionFrom(question: Question): DraftQuestion {
  return draftQuestion(question, true)
}

/** Adds questions from the teacher's own bank (or shared ones) as editable copies. */
export function addSavedQuestions(
  draft: QuestionSetDraft,
  questions: readonly Question[],
): QuestionSetDraft {
  return appendQuestions(
    draft,
    questions.map((q) => draftQuestion(q, true)),
  )
}

/** Drops blank starter questions, then adds `more`, skipping prompts the draft already has. */
function appendQuestions(draft: QuestionSetDraft, more: DraftQuestion[]): QuestionSetDraft {
  const kept = draft.questions.filter((q) => !isBlank(q))
  const have = new Set(kept.map((q) => q.prompt.trim().toLowerCase()))
  const added = more.filter((q) => {
    const key = q.prompt.trim().toLowerCase()
    if (have.has(key)) return false
    have.add(key)
    return true
  })
  return { ...draft, questions: [...kept, ...added] }
}

/**
 * A draft question as it would go into the teacher's bank, or what it still needs. Pictures stay
 * behind: they live in the teacher's own storage folder, which other teachers can't read.
 */
export function questionForBank(q: DraftQuestion): Question | string {
  const need = questionNeeds(q)
  if (need) return need
  const candidate = candidateQuestion(q, crypto.randomUUID())
  delete candidate.image
  delete candidate.imageAlt
  return parseSavedQuestion(candidate) ?? 'Finish this question first.'
}

/**
 * What a draft question still needs, in the order a teacher fills it in, or null when it is
 * ready to save. Shown in the question builder's sidebar; saving still runs the full checks.
 */
export function questionNeeds(q: DraftQuestion): string | null {
  if (isBlank(q)) return 'Not started'
  if (q.prompt.trim() === '') return 'Needs a question'
  if ((q.type === 'blank' || q.type === 'text') && !q.prompt.includes(BLANK)) {
    return `Add ${BLANK} for the blank`
  }
  const filled = q.choices.filter((c) => c.trim() !== '').length
  switch (q.type) {
    case 'order':
      return filled < 2 ? 'Needs 2 items' : null
    case 'match':
      if (filled < 2) return 'Needs 2 pairs'
      return q.choices.every((c, i) => !c.trim() || q.matches[i]?.trim())
        ? null
        : 'Fill in every match'
    case 'text':
      return filled === 0 ? 'Needs an answer' : null
    case 'number':
      return parseNumber(q.choices[0] ?? '') ? null : 'Needs a number answer'
    case 'multi':
      if (filled < LIMITS.minChoices) return 'Needs 2 choices'
      return q.answerIndexes.some((i) => q.choices[i]?.trim()) ? null : 'Check the right answers'
    default:
      if (filled < LIMITS.minChoices) return 'Needs 2 choices'
      if (q.answerIndex === null || q.choices[q.answerIndex]?.trim() === '') {
        return 'Pick the right answer'
      }
      return null
  }
}

/** The indexes of questions with a save problem, from issue keys like "q3.prompt". */
export function questionsWithIssues(keys: Iterable<string>): Set<number> {
  const found = new Set<number>()
  for (const key of keys) {
    const match = /^q(\d+)\./.exec(key)
    if (match) found.add(Number(match[1]))
  }
  return found
}

/**
 * The draft without questions nothing was typed into (Enter on the last choice leaves one),
 * so they don't block saving. Returns the same draft when there is nothing to drop, and keeps
 * a fully blank draft as it is so saving can say what to fill in.
 */
export function dropBlankQuestions(draft: QuestionSetDraft): QuestionSetDraft {
  const kept = draft.questions.filter((q) => !isBlank(q))
  return kept.length === draft.questions.length || kept.length === 0
    ? draft
    : { ...draft, questions: kept }
}

// Builder helpers (QuestionBuilder): pure, so they are tested in questionSetDraft.test.ts.

/** Removes one answer row, keeping the right answer(s) and matches lined up. */
export function withoutChoice(question: DraftQuestion, choice: number): DraftQuestion {
  const answer = question.answerIndex
  const shift = (i: number) => (i > choice ? i - 1 : i)
  return {
    ...question,
    choices: question.choices.filter((_, c) => c !== choice),
    answerIndex: answer === null || answer === choice ? null : shift(answer),
    answerIndexes: question.answerIndexes.filter((i) => i !== choice).map(shift),
    matches: question.matches.filter((_, c) => c !== choice),
  }
}

/** What the type picker shows: true/false is a multiple-choice question with True, False. */
export type Kind = DraftType | 'tf'

export function kindOf(q: DraftQuestion): Kind {
  return q.type === 'choice' && isTrueFalse(q.choices) ? 'tf' : q.type
}

/** How many answer rows a question can have. */
export function rowLimits(q: DraftQuestion): { min: number; max: number } {
  if (q.type === 'text') return { min: 1, max: LIMITS.maxAnswers }
  if (q.type === 'number') return { min: 1, max: 1 }
  if (q.type === 'order') return { min: 2, max: LIMITS.maxItems }
  if (q.type === 'match') return { min: 2, max: LIMITS.maxPairs }
  if (kindOf(q) === 'tf') return { min: 2, max: 2 }
  return { min: LIMITS.minChoices, max: LIMITS.maxChoices }
}

/** The right answer as typed so far, for the folded card. */
export function draftAnswer(q: DraftQuestion): string {
  const rows = q.choices.map((c) => c.trim())
  switch (q.type) {
    case 'text':
      return rows.filter(Boolean).join(' or ')
    case 'number':
      return rows[0] ?? ''
    case 'order':
      return rows.filter(Boolean).join(' → ')
    case 'match':
      return rows
        .map((left, i) => (left ? `${left} → ${q.matches[i]?.trim() ?? ''}` : ''))
        .filter(Boolean)
        .join('; ')
    case 'multi':
      return q.answerIndexes
        .map((i) => rows[i])
        .filter(Boolean)
        .join(', ')
    default:
      return q.answerIndex === null ? '' : (rows[q.answerIndex] ?? '')
  }
}
