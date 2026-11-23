import { describe, expect, it } from 'vitest'
import { badges, streak } from '@/lib/badges'

const at = (day: string) => `${day}T15:00:00`
const now = new Date('2026-11-12T10:00:00')

describe('streak', () => {
  it('counts days in a row up to today, and keeps a streak alive until today ends', () => {
    expect(streak([], now)).toEqual({ current: 0, best: 0 })
    expect(streak([at('2026-11-10'), at('2026-11-11'), at('2026-11-12')], now).current).toBe(3)
    // Played yesterday but not yet today: still a 2-day streak.
    expect(streak([at('2026-11-10'), at('2026-11-11')], now).current).toBe(2)
    // Missed yesterday: the streak is over.
    expect(streak([at('2026-11-09'), at('2026-11-10')], now).current).toBe(0)
  })

  it('remembers the best run, counting each day once', () => {
    const days = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-03', '2026-11-05'].map(at)
    expect(streak(days, now)).toEqual({ current: 0, best: 3 })
  })
})

describe('badges', () => {
  const play = (game: string, day: string, score: number, stars: number | null = null) => ({
    game_instance_id: game,
    completed_at: at(day),
    score,
    total: 10,
    stars,
  })
  const earned = (list: ReturnType<typeof badges>) => list.filter((b) => b.earned).map((b) => b.id)

  it('earns nothing before any play', () => {
    expect(earned(badges([], 0, 0))).toEqual([])
  })

  it('earns badges for effort and mastery from the plays', () => {
    const plays = [
      play('g1', '2026-11-01', 4),
      play('g1', '2026-11-02', 9, 2), // +50 points: a comeback
      play('g2', '2026-11-03', 10, 3),
    ]
    expect(earned(badges(plays, 5, 3))).toEqual([
      'first-play',
      'three-stars',
      'comeback',
      'reviewer',
      'streak-3',
    ])
  })

  it('needs 3 stars in five different games for Superstar', () => {
    const perfect = ['a', 'b', 'c', 'd', 'e'].map((g) => play(g, '2026-11-01', 10, 3))
    expect(earned(badges(perfect, 0, 1))).toContain('five-perfect')
    expect(earned(badges(perfect.slice(0, 4), 0, 1))).not.toContain('five-perfect')
  })
})
