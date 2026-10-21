import { describe, expect, it, vi } from 'vitest'
import type { FinishedPlay } from '@/lib/games'
import { averagePercent, pickPlays } from '@/lib/results'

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
