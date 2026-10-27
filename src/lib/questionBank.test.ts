import { describe, expect, it, vi } from 'vitest'
import { filterBank, topicsFor } from '@/lib/questionBank'
import type { BankQuestion } from '@/lib/questionBank'
import { questionSetIssues } from '@/lib/questionSet'
import { addBankQuestions, draftToCandidate, emptyDraft } from '@/lib/questionSetDraft'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const bank: BankQuestion[] = [
  {
    id: '1',
    gradeLevel: 3,
    subject: 'math',
    topic: 'Fractions',
    prompt: 'Which is 1/2?',
    choices: ['2/4', '1/4'],
    answerIndex: 0,
  },
  {
    id: '2',
    gradeLevel: 3,
    subject: 'science',
    topic: 'Weather',
    prompt: 'What is rain?',
    choices: ['precipitation', 'erosion'],
    answerIndex: 0,
  },
  {
    id: '3',
    gradeLevel: 4,
    subject: 'math',
    topic: 'Fractions',
    prompt: 'What is 3/4 of 8?',
    choices: ['6', '3'],
    answerIndex: 0,
  },
]

describe('question bank helpers', () => {
  it('filters by grade, subject, topic, and search text', () => {
    const none = { grade: null, subject: null, topic: null, search: '' }
    expect(filterBank(bank, none)).toHaveLength(3)
    expect(filterBank(bank, { ...none, grade: 3 }).map((q) => q.id)).toEqual(['1', '2'])
    expect(filterBank(bank, { ...none, subject: 'math', topic: 'Fractions' })).toHaveLength(2)
    expect(filterBank(bank, { ...none, search: 'PRECIP' }).map((q) => q.id)).toEqual(['2'])
  })

  it('counts topics for a grade and subject', () => {
    expect(topicsFor(bank, 3, null)).toEqual([
      { topic: 'Fractions', count: 1 },
      { topic: 'Weather', count: 1 },
    ])
    expect(topicsFor(bank, null, 'math')).toEqual([{ topic: 'Fractions', count: 2 }])
  })
})

describe('addBankQuestions', () => {
  it('replaces the blank starter question and produces a valid set', () => {
    const draft = emptyDraft(3)
    draft.title = 'Review'
    const next = addBankQuestions(draft, bank)
    expect(next.questions).toHaveLength(3)
    expect(questionSetIssues(draftToCandidate(next))).toEqual([])
  })

  it('keeps typed questions and skips prompts already in the set', () => {
    const draft = addBankQuestions(emptyDraft(3), [bank[0]])
    const again = addBankQuestions(draft, [bank[0], bank[1]])
    expect(again.questions.map((q) => q.prompt)).toEqual(['Which is 1/2?', 'What is rain?'])
  })
})
