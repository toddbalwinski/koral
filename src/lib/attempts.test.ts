import { describe, expect, it, vi } from 'vitest'
import { attemptRows, formatSeconds } from '@/lib/attempts'
import type { AttemptAnswer } from '@/lib/attempts'
import type { QuestionSet } from '@/lib/types'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

// One play, question by question, for the teacher's attempt history.
const set: QuestionSet = {
  version: 1,
  title: 'Mixed',
  gradeLevel: 4,
  questions: [
    { id: 'q1', prompt: '3 x 4 = ?', choices: ['12', '7'], answerIndex: 0 },
    { id: 'q2', type: 'text', prompt: 'Capital of France?', answers: ['Paris'] },
    {
      id: 'q3',
      type: 'multi',
      prompt: 'Even numbers?',
      choices: ['1', '2', '4'],
      answerIndexes: [1, 2],
    },
    { id: 'q4', type: 'order', prompt: 'Smallest first', items: ['1', '5', '9'] },
  ],
}

const answer = (patch: Partial<AttemptAnswer>): AttemptAnswer => ({
  question_id: 'q1',
  round: 0,
  answered_at: '2026-12-02T10:00:00Z',
  is_correct: true,
  points: 1000,
  chosen_index: null,
  chosen_indexes: null,
  answer_text: null,
  answer_list: null,
  elapsed_ms: null,
  speed_points: null,
  streak_points: null,
  ...patch,
})

describe('attemptRows', () => {
  it('lists every answer in the order given, with the answer, the right answer, and the result', () => {
    const rows = attemptRows(set, [
      answer({
        question_id: 'q2',
        answered_at: '2026-12-02T10:00:05Z',
        is_correct: false,
        points: 0,
        answer_text: ' London ',
      }),
      answer({ question_id: 'q1', chosen_index: 0, answered_at: '2026-12-02T10:00:01Z' }),
      answer({ question_id: 'q3', answered_at: '2026-12-02T10:00:09Z', chosen_indexes: [2, 1] }),
      answer({
        question_id: 'q4',
        answered_at: '2026-12-02T10:00:12Z',
        is_correct: false,
        points: 0,
        answer_list: ['5', '1', '9'],
      }),
    ])
    expect(rows.map((r) => [r.number, r.prompt, r.answer, r.rightAnswer, r.result])).toEqual([
      [1, '3 x 4 = ?', '12', '12', 'right'],
      [2, 'Capital of France?', 'London', 'Paris', 'wrong'],
      [3, 'Even numbers?', '2, 4', '2, 4', 'right'],
      [4, 'Smallest first', '5 → 1 → 9', '1 → 5 → 9', 'wrong'],
    ])
  })

  it('shows a timeout as its own result', () => {
    const [row] = attemptRows(set, [
      answer({ chosen_index: -1, is_correct: false, points: 0, elapsed_ms: 30000 }),
    ])
    expect([row.result, row.answer, row.seconds]).toEqual(['timeout', 'Ran out of time', 30])
  })

  it('splits the points into base, speed bonus, and streak bonus when they were stored', () => {
    const [fast] = attemptRows(set, [
      answer({ points: 2250, speed_points: 250, streak_points: 1500, elapsed_ms: 5000 }),
    ])
    expect(fast.breakdown).toEqual({ base: 500, speed: 250, streak: 1500 })
    expect(fast.seconds).toBe(5)
  })

  it('has no split or time for answers saved before they were recorded', () => {
    const [old] = attemptRows(set, [answer({})])
    expect([old.breakdown, old.seconds]).toEqual([null, null])
  })

  it('numbers endless rounds and keeps answers to questions no longer in the set', () => {
    const rows = attemptRows(set, [
      answer({ question_id: 'q1', chosen_index: 0, answered_at: '2026-12-02T10:00:01Z' }),
      answer({
        question_id: 'q1',
        round: 1,
        chosen_index: 1,
        is_correct: false,
        points: 0,
        answered_at: '2026-12-02T10:00:20Z',
      }),
      answer({ question_id: 'gone', answered_at: '2026-12-02T10:00:30Z' }),
    ])
    expect(rows.map((r) => [r.number, r.round, r.answer])).toEqual([
      [1, 0, '12'],
      [2, 1, '7'],
      [3, 0, '?'],
    ])
    expect(rows[2].prompt).toBe('(This question was changed or removed)')
  })
})

describe('formatSeconds', () => {
  it('shows tenths under 10 s and whole seconds after', () => {
    expect(formatSeconds(null)).toBe('—')
    expect(formatSeconds(4.25)).toBe('4.3 s')
    expect(formatSeconds(12.6)).toBe('13 s')
  })
})
