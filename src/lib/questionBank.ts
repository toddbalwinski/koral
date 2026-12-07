import type { Json } from '@/lib/database.types'
import { allPages } from '@/lib/paging'
import { supabase } from '@/lib/supabase'
import type { GradeLevel } from '@/lib/types'

import { SUBJECTS } from '@/lib/labels'
import type { Subject } from '@/lib/labels'

export type BankSubject = Subject

export const BANK_SUBJECTS = SUBJECTS

export type BankQuestion = {
  id: string
  gradeLevel: GradeLevel
  subject: BankSubject
  topic: string
  prompt: string
  /** Multiple choice: 2-4 choices and the right one. Typed number: no choices. */
  choices: string[]
  answerIndex: number | null
  /** Typed number questions: the answer to type; null for multiple choice. */
  answer: string | null
}

// Supabase returns at most 1000 rows per request by default.
function toChoices(value: Json): string[] {
  return Array.isArray(value) ? value.filter((c): c is string => typeof c === 'string') : []
}

/** The whole question bank (teachers only; RLS hides it from students). */
export async function listQuestionBank(): Promise<BankQuestion[]> {
  const rows = await allPages((from, to) =>
    supabase
      .from('question_bank')
      .select('id, grade_level, subject, topic, prompt, choices, answer_index, answer')
      .order('grade_level')
      .order('subject')
      .order('topic')
      .order('slug')
      .range(from, to),
  )
  return rows.map((r) => ({
    id: r.id,
    gradeLevel: r.grade_level as GradeLevel,
    subject: r.subject as BankSubject,
    topic: r.topic,
    prompt: r.prompt,
    choices: toChoices(r.choices),
    answerIndex: r.answer_index,
    answer: r.answer,
  }))
}

export type BankFilter = {
  grade: GradeLevel | null
  subject: BankSubject | null
  topic: string | null
  search: string
}

export function filterBank(bank: readonly BankQuestion[], filter: BankFilter): BankQuestion[] {
  const needle = filter.search.trim().toLowerCase()
  return bank.filter(
    (q) =>
      (filter.grade === null || q.gradeLevel === filter.grade) &&
      (filter.subject === null || q.subject === filter.subject) &&
      (filter.topic === null || q.topic === filter.topic) &&
      (needle === '' ||
        q.prompt.toLowerCase().includes(needle) ||
        q.topic.toLowerCase().includes(needle) ||
        q.choices.some((c) => c.toLowerCase().includes(needle))),
  )
}

/** Topics available for a grade and subject, with how many questions each has. */
export function topicsFor(
  bank: readonly BankQuestion[],
  grade: GradeLevel | null,
  subject: BankSubject | null,
): { topic: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const q of bank) {
    if ((grade !== null && q.gradeLevel !== grade) || (subject !== null && q.subject !== subject)) {
      continue
    }
    counts.set(q.topic, (counts.get(q.topic) ?? 0) + 1)
  }
  return [...counts]
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => a.topic.localeCompare(b.topic))
}

/** Questions in an SOL practice test (a round, not a full-length SOL test). */
export const PRACTICE_TEST_SIZE = 20

/**
 * An SOL practice test for one grade and subject: one question from each topic in turn (the SOL
 * strands named in the topic, e.g. "Percents (SOL 6.NS)"), so every strand is covered before any
 * topic gives a second question.
 */
export function practiceTest(
  bank: readonly BankQuestion[],
  grade: GradeLevel,
  subject: BankSubject,
  size = PRACTICE_TEST_SIZE,
): BankQuestion[] {
  const byTopic = new Map<string, BankQuestion[]>()
  for (const q of bank) {
    if (q.gradeLevel === grade && q.subject === subject) {
      byTopic.set(q.topic, [...(byTopic.get(q.topic) ?? []), q])
    }
  }
  const topics = [...byTopic.values()]
  const out: BankQuestion[] = []
  for (let round = 0; out.length < size && topics.some((qs) => round < qs.length); round++) {
    for (const qs of topics) if (round < qs.length && out.length < size) out.push(qs[round])
  }
  return out
}
