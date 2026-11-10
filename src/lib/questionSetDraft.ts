import { LIMITS, TRUE_FALSE_CHOICES } from '@/lib/questionSet'
import type { BankQuestion } from '@/lib/questionBank'
import type { GradeLevel, MultipleChoiceQuestion, QuestionSet } from '@/lib/types'

// Editor state for a question set. Unlike a QuestionSet it may be incomplete:
// blank fields, no correct answer marked yet.

export type DraftQuestion = {
  /** Stable key for React and element ids; never saved. */
  key: string
  prompt: string
  choices: string[]
  answerIndex: number | null
  /** The saved question this was loaded from. Its id is kept only while nothing changes. */
  original: MultipleChoiceQuestion | null
}

export type QuestionSetDraft = {
  title: string
  gradeLevel: GradeLevel
  questions: DraftQuestion[]
}

/** What a draft turns into. Validate with questionSetIssues() / parseQuestionSet(). */
export type QuestionSetCandidate = Omit<QuestionSet, 'questions'> & {
  questions: (Omit<MultipleChoiceQuestion, 'answerIndex'> & { answerIndex: number | null })[]
}

let lastKey = 0
function newKey(): string {
  lastKey += 1
  return `q${lastKey}`
}

export function emptyQuestion(): DraftQuestion {
  return {
    key: newKey(),
    prompt: '',
    choices: Array.from({ length: LIMITS.minChoices }, () => ''),
    answerIndex: null,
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
    choices: [...TRUE_FALSE_CHOICES],
    answerIndex: answer === 0 || answer === 1 ? answer : null,
  }
}

export function emptyDraft(gradeLevel: GradeLevel): QuestionSetDraft {
  return { title: '', gradeLevel, questions: [emptyQuestion()] }
}

/**
 * Loads a question set into the editor. `copy` (for samples) forgets the original
 * questions, so every question gets a new id when saved.
 */
export function draftFrom(questionSet: QuestionSet, { copy }: { copy: boolean }): QuestionSetDraft {
  return {
    title: questionSet.title,
    gradeLevel: questionSet.gradeLevel,
    questions: questionSet.questions.map((q) => ({
      key: newKey(),
      prompt: q.prompt,
      choices: [...q.choices],
      answerIndex: q.answerIndex,
      original: copy ? null : q,
    })),
  }
}

/** True once the teacher has typed anything, so replacing the draft would lose work. */
export function hasContent(draft: QuestionSetDraft): boolean {
  return (
    draft.title.trim() !== '' ||
    draft.questions.some((q) => q.prompt.trim() !== '' || q.choices.some((c) => c.trim() !== ''))
  )
}

function sameQuestion(
  a: MultipleChoiceQuestion,
  b: Omit<QuestionSetCandidate['questions'][number], 'id'>,
): boolean {
  return (
    a.prompt === b.prompt &&
    a.answerIndex === b.answerIndex &&
    a.choices.length === b.choices.length &&
    a.choices.every((c, i) => c === b.choices[i])
  )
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
      const trimmed = {
        prompt: q.prompt.trim(),
        choices: q.choices.map((c) => c.trim()),
        answerIndex: q.answerIndex,
      }
      const id =
        q.original && sameQuestion(q.original, trimmed) ? q.original.id : crypto.randomUUID()
      return { id, ...trimmed }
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
  const kept = draft.questions.filter((q) => !isBlank(q))
  const have = new Set(kept.map((q) => q.prompt.trim().toLowerCase()))
  const added: DraftQuestion[] = []
  for (const b of bank) {
    const key = b.prompt.trim().toLowerCase()
    if (have.has(key)) continue
    have.add(key)
    added.push({
      key: newKey(),
      prompt: b.prompt,
      choices: [...b.choices],
      answerIndex: b.answerIndex,
      original: null,
    })
  }
  return { ...draft, questions: [...kept, ...added] }
}

/**
 * What a draft question still needs, in the order a teacher fills it in, or null when it is
 * ready to save. Shown in the question builder's sidebar; saving still runs the full checks.
 */
export function questionNeeds(q: DraftQuestion): string | null {
  if (isBlank(q)) return 'Not started'
  if (q.prompt.trim() === '') return 'Needs a question'
  if (q.choices.filter((c) => c.trim() !== '').length < LIMITS.minChoices) return 'Needs 2 choices'
  if (q.answerIndex === null || q.choices[q.answerIndex]?.trim() === '') {
    return 'Pick the right answer'
  }
  return null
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
