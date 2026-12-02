import { describe, expect, it } from 'vitest'
import { ASSIGNMENT_STATUS_LABEL, assignmentStatus, goalProgressKey } from '@/lib/assignments'
import type { FinishedPlay } from '@/lib/games'

// Must 3 (context/qa-evidence.md): the roster shows each student's status per assignment.
// Completed means the student met the game's goal (game-design §9), not just that they played.
const play = (completedAt: string) => ({ completed_at: completedAt }) as FinishedPlay
const due = '2026-11-13T23:59:59.000Z'

describe('assignmentStatus', () => {
  it('is not started with no finished plays', () => {
    expect(assignmentStatus(due, [], null)).toBe('not-started')
    expect(assignmentStatus(null, [], null)).toBe('not-started')
  })

  it('is not met yet when the student played but never met the goal', () => {
    expect(assignmentStatus(due, [play('2026-11-10T10:00:00Z')], null)).toBe('not-met')
    expect(assignmentStatus(null, [play('2026-11-10T10:00:00Z')], null)).toBe('not-met')
  })

  it('is completed when the goal was met and there is no due date', () => {
    expect(assignmentStatus(null, [play('2026-12-01T10:00:00Z')], '2026-12-01T10:00:00Z')).toBe(
      'completed',
    )
  })

  it('is completed when the goal was first met on or before the due time', () => {
    expect(assignmentStatus(due, [play(due)], due)).toBe('completed')
    // A later replay doesn't make it late.
    const plays = [play('2026-11-10T10:00:00Z'), play('2026-11-20T10:00:00Z')]
    expect(assignmentStatus(due, plays, '2026-11-10T10:00:00Z')).toBe('completed')
  })

  it('is late when the goal was first met after the due date, even if they played before it', () => {
    const plays = [play('2026-11-10T10:00:00Z'), play('2026-11-20T10:00:00Z')]
    expect(assignmentStatus(due, plays, '2026-11-20T10:00:00Z')).toBe('late')
  })

  it('has a label for every status', () => {
    expect(ASSIGNMENT_STATUS_LABEL).toEqual({
      completed: 'Completed',
      late: 'Late',
      'not-met': 'Goal not met yet',
      'not-started': 'Not started',
    })
  })

  it('keys goal progress by game and student', () => {
    expect(goalProgressKey('g1', 's1')).toBe('g1:s1')
  })
})
