import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const { gradebookRows } = await import('@/lib/gradebook')
import type { ClassStudent } from '@/lib/classes'
import type { FinishedPlay, GameInstance } from '@/lib/games'

function play(student: string, game: string, score: number, day: string): FinishedPlay {
  return {
    id: `${student}-${game}-${day}`,
    student_id: student,
    game_instance_id: game,
    content_id: 'c',
    score,
    total: 10,
    points: null,
    stars: null,
    practice_ids: null,
    started_at: `${day}T10:00:00`,
    completed_at: `${day}T10:05:00`,
  } as FinishedPlay
}

const ana = { studentId: 'ana', displayName: 'Ana' } as ClassStudent
const ben = { studentId: 'ben', displayName: 'Ben' } as ClassStudent
const tables = { id: 'g1', title: 'Tables', due_at: null } as GameInstance
const forAna = { id: 'g2', title: 'Review', due_at: null, student_ids: ['ana'] } as GameInstance

describe('gradebookRows', () => {
  // Newest first, as listPlaySessions returns them.
  const sessions = [play('ana', 'g1', 6, '2026-11-09'), play('ana', 'g1', 9, '2026-11-08')]
  const rows = gradebookRows([ana, ben], [tables, forAna], sessions, new Map())

  it('has a header with two columns per game', () => {
    expect(rows[0]).toEqual([
      'Student',
      'Plays',
      'Average %',
      'Last played',
      'May need help',
      'Tables: best',
      'Tables: status',
      'Review: best',
      'Review: status',
    ])
  })

  it('gives plays, average, last played and the best score per game', () => {
    expect(rows[1].slice(0, 4)).toEqual(['Ana', 2, 75, '2026-11-09'])
    expect(rows[1][5]).toBe('9/10')
  })

  it('marks a group game "Not assigned" for students outside the group', () => {
    expect(rows[2].slice(7)).toEqual(['', 'Not assigned'])
    expect(rows[1][7]).toBe('')
  })
})
