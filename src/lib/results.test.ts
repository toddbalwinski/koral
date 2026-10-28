import { describe, expect, it, vi } from 'vitest'
import type { FinishedPlay } from '@/lib/games'
import { averagePercent, pickPlays, rankByFor } from '@/lib/results'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const play = (id: string, student: string, score: number, at: string) =>
  ({ id, student_id: student, score, total: 4, completed_at: at }) as FinishedPlay

describe('pickPlays', () => {
  it('picks best by percent (newest on ties) and latest by time', () => {
    const plays = [
      play('a', 's1', 3, '2026-10-01T00:00:00Z'),
      play('b', 's1', 3, '2026-10-02T00:00:00Z'),
      play('c', 's1', 1, '2026-10-03T00:00:00Z'),
    ]
    const { best, latest } = pickPlays(plays)
    expect(best.get('s1')?.id).toBe('b')
    expect(latest.get('s1')?.id).toBe('c')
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
