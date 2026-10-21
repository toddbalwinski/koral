import { describe, expect, it, vi } from 'vitest'
import type { FinishedPlay } from '@/lib/games'
import { pickPlays } from '@/lib/results'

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
