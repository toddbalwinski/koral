import { describe, expect, it } from 'vitest'
import { assignmentStatus } from '@/lib/assignments'
import type { FinishedPlay } from '@/lib/games'

// Must 3 (context/qa-evidence.md): the roster shows each student's status per assignment.
const play = (completedAt: string) => ({ completed_at: completedAt }) as FinishedPlay
const due = '2026-11-13T23:59:59.000Z'

describe('assignmentStatus', () => {
  it('is not started with no finished plays', () => {
    expect(assignmentStatus(due, [])).toBe('not-started')
    expect(assignmentStatus(null, [])).toBe('not-started')
  })
  it('is completed by any play when there is no due date', () => {
    expect(assignmentStatus(null, [play('2026-12-01T10:00:00Z')])).toBe('completed')
  })
  it('is completed by a play on or before the due time, even with later replays', () => {
    expect(assignmentStatus(due, [play('2026-11-13T23:59:59.000Z')])).toBe('completed')
    expect(
      assignmentStatus(due, [play('2026-11-20T10:00:00Z'), play('2026-11-10T10:00:00Z')]),
    ).toBe('completed')
  })
  it('is late when every play came after the due date', () => {
    expect(assignmentStatus(due, [play('2026-11-14T00:00:01Z')])).toBe('late')
  })
})
