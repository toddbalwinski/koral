import { describe, expect, it, vi } from 'vitest'
import { changeText, classReport, compareClasses } from '@/lib/classReport'
import type { FinishedPlay } from '@/lib/games'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const now = new Date('2026-12-13T12:00:00Z')
const math = { id: 'math', name: 'Math' }
const games = [
  { id: 'g1', class_id: 'math', due_at: '2026-12-05T00:00:00Z' },
  { id: 'g2', class_id: 'math', due_at: '2026-12-05T00:00:00Z' },
  { id: 'g3', class_id: 'math', due_at: '2026-12-05T00:00:00Z' },
  { id: 'g4', class_id: 'math', due_at: '2026-12-25T00:00:00Z' },
  { id: 'g5', class_id: 'math', due_at: null, archived_at: '2026-12-01T00:00:00Z' },
  { id: 'g6', class_id: 'art', due_at: null },
]
const play = (game: string, day: string, score: number, stars = 1) =>
  ({
    game_instance_id: game,
    completed_at: `2026-12-${day}T10:00:00Z`,
    score,
    total: 10,
    stars,
  }) as FinishedPlay

describe('classReport', () => {
  it('counts only that class, its best stars, and what was on time, late or missing', () => {
    const report = classReport(
      math,
      games,
      [
        play('g1', '09', 9, 2),
        play('g1', '04', 5, 1),
        play('g2', '07', 4, 0),
        play('g6', '04', 10, 3),
      ],
      now,
    )
    expect(report).toEqual({
      classId: 'math',
      name: 'Math',
      average: 60,
      games: 4, // the archived game was never played
      played: 2,
      stars: 2,
      onTime: 1,
      late: 1,
      missing: 1,
      change: null,
    })
  })
  it('compares recent plays with earlier ones', () => {
    const plays = [
      play('g1', '01', 4),
      play('g1', '02', 4),
      play('g1', '03', 8),
      play('g1', '04', 8),
    ]
    expect(classReport(math, games, plays, now).change).toBe(40)
    expect([changeText(40), changeText(-8), changeText(2), changeText(null)]).toEqual([
      'Up 40 points lately',
      'Down 8 points lately',
      'Steady',
      null,
    ])
  })
})

describe('compareClasses', () => {
  const report = (name: string, average: number | null) => ({ name, average }) as never
  it('names the strongest class and the one needing practice', () => {
    expect(compareClasses([report('Math', 60), report('Art', 90), report('New', null)])).toBe(
      "You're doing best in Art (90%). Math needs the most practice (60%).",
    )
    expect(compareClasses([report('Math', 82), report('Art', 80)])).toContain('about the same')
    expect(compareClasses([report('Math', 82), report('New', null)])).toBeNull()
  })
})
