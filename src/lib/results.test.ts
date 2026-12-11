import { describe, expect, it, vi } from 'vitest'
import type { FinishedPlay } from '@/lib/games'
import {
  averagePercent,
  playPercent,
  pickPlays,
  rankByFor,
  reviewQuestionIds,
  studentsWhoMissed,
} from '@/lib/results'
import type { PlayAnswer, QuestionAccuracy } from '@/lib/results'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const play = (id: string, student: string, score: number, at: string) =>
  ({ id, student_id: student, score, total: 4, completed_at: at }) as FinishedPlay

describe('pickPlays', () => {
  it('picks best by percent (earliest on ties, like the leaderboard) and latest by time', () => {
    const plays = [
      play('a', 's1', 3, '2026-10-01T00:00:00Z'),
      play('b', 's1', 3, '2026-10-02T00:00:00Z'),
      play('c', 's1', 1, '2026-10-03T00:00:00Z'),
    ]
    const { best, latest } = pickPlays(plays)
    expect(best.get('s1')?.id).toBe('a')
    expect(latest.get('s1')?.id).toBe('c')
    // The same whatever order the plays arrive in (listPlaySessions gives newest first).
    expect(pickPlays([...plays].reverse()).best.get('s1')?.id).toBe('a')
  })
})

describe('pickPlays by points', () => {
  it('picks the highest points even when the percent is lower', () => {
    const a = { ...play('a', 's1', 4, '2026-10-01T00:00:00Z'), points: 1500 } as FinishedPlay
    const b = { ...play('b', 's1', 2, '2026-10-02T00:00:00Z'), points: 1900 } as FinishedPlay
    expect(pickPlays([a, b], 'percent').best.get('s1')?.id).toBe('a')
    expect(pickPlays([a, b], 'points').best.get('s1')?.id).toBe('b')
  })
})

describe('playPercent', () => {
  it('rounds one play to a whole percent', () => {
    expect(playPercent({ score: 2, total: 3 } as FinishedPlay)).toBe(67)
  })
})

describe('averagePercent', () => {
  it('averages score ratios as a whole percent, or null with no plays', () => {
    expect(averagePercent([])).toBeNull()
    const plays = [
      play('a', 's1', 4, '2026-10-01T00:00:00Z'),
      play('b', 's2', 1, '2026-10-01T00:00:00Z'),
    ]
    expect(averagePercent(plays)).toBe(63) // (100% + 25%) / 2 = 62.5
  })
})

describe('rankByFor', () => {
  it('ranks speed-bonus and Reef Runner games by points, like the leaderboard', () => {
    expect(rankByFor({ speed_bonus: true, template: 'target-shoot' })).toBe('points')
    expect(rankByFor({ speed_bonus: false, template: 'reef-runner' })).toBe('points')
    expect(rankByFor({ speed_bonus: false, template: 'boat-race' })).toBe('percent')
  })
})

describe('a review of missed questions', () => {
  const row = (id: string, percent: number | null) =>
    ({
      question: { id },
      index: 0,
      correct: 0,
      answered: percent === null ? 0 : 4,
      percent,
    }) as unknown as QuestionAccuracy
  const answer = (session: string, question: string, right: boolean) =>
    ({ session_id: session, question_id: question, is_correct: right }) as PlayAnswer

  it('suggests answered questions under 70% right, most missed first', () => {
    expect(reviewQuestionIds([row('a', 20), row('b', 65), row('c', 70), row('d', null)])).toEqual([
      'a',
      'b',
    ])
  })

  it('finds the students whose best play missed any of them', () => {
    const best = [play('p1', 'ana', 1, '2026-11-01'), play('p2', 'ben', 4, '2026-11-01')]
    const answers = [
      answer('p1', 'a', false),
      answer('p2', 'a', true),
      answer('p2', 'b', false),
      answer('old', 'a', false), // not a best play
    ]
    expect(studentsWhoMissed(best, answers, ['a'])).toEqual(['ana'])
    expect(studentsWhoMissed(best, answers, ['a', 'b']).sort()).toEqual(['ana', 'ben'])
  })
})
