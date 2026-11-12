import { describe, expect, it } from 'vitest'
import { classFinding } from '@/lib/classSummary'

const now = new Date('2026-11-10T12:00:00Z')
const a = { id: 'a', title: 'Times tables', due_at: null }
const b = { id: 'b', title: 'Fractions', due_at: '2026-11-03T23:59:00Z' }

describe('classFinding', () => {
  it('asks for students first, then games', () => {
    expect(classFinding('ABC234', [], [a], [], now)).toContain('Share code ABC234')
    expect(classFinding('ABC234', ['s1'], [], [], now)).toMatch(/^No games yet/)
  })

  it('names the soonest-due game with students still to play', () => {
    const plays = [{ game_instance_id: 'b', student_id: 's1' }]
    expect(classFinding('X', ['s1', 's2', 's3'], [a, b], plays, now)).toMatch(
      /^2 of 3 students haven’t played Fractions, which was due/,
    )
  })

  it('skips games everyone has played', () => {
    const plays = [
      { game_instance_id: 'b', student_id: 's1' },
      { game_instance_id: 'a', student_id: 's1' },
    ]
    expect(classFinding('X', ['s1'], [a, b], plays, now)).toBe('Everyone has played every game.')
    expect(classFinding('X', ['s1'], [a, b], plays.slice(0, 1), now)).toBe(
      '1 of 1 student hasn’t played Times tables yet.',
    )
  })

  it('counts only the students a group game is for', () => {
    const review = { ...b, id: 'r', title: 'Review', student_ids: ['s2'] }
    expect(classFinding('X', ['s1', 's2', 's3'], [review], [], now)).toMatch(
      /^1 of 1 student hasn’t played Review/,
    )
    const done = [{ game_instance_id: 'r', student_id: 's2' }]
    expect(classFinding('X', ['s1', 's2', 's3'], [review], done, now)).toBe(
      'Everyone has played every game.',
    )
  })
})
