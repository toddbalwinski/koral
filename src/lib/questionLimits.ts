import type { QuestionType } from '@/lib/types'

// The limits a question set must keep and the keys its problems are reported under.

export const QUESTION_TYPES: readonly QuestionType[] = [
  'blank',
  'text',
  'number',
  'multi',
  'order',
  'match',
]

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
  /** A question's skill. Bank topics ("Literary text: theme, point of view, ... (SOL 6.RL)") fit. */
  topic: 80,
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

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
