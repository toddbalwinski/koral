import { describe, expect, it } from 'vitest'
import { earliestDay, pastDayProblem, todayInput } from '@/lib/dates'

describe('picked days', () => {
  const dec14 = new Date(2026, 11, 14, 9, 30)

  it("names today's local day", () => {
    expect(todayInput(dec14)).toBe('2026-12-14')
    expect(todayInput(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })

  it('refuses a day that has passed, but keeps the one a game already has', () => {
    expect(pastDayProblem('2026-12-13', 'due date', '', dec14)).toBe(
      'That due date has already passed. Pick today or a later day.',
    )
    expect(pastDayProblem('2026-12-14', 'due date', '', dec14)).toBeNull()
    expect(pastDayProblem('2027-01-02', 'due date', '', dec14)).toBeNull()
    expect(pastDayProblem('', 'due date', '', dec14)).toBeNull()
    expect(pastDayProblem('2026-11-03', 'due date', '2026-11-03', dec14)).toBeNull()
    expect(pastDayProblem('2026-11-04', 'due date', '2026-11-03', dec14)).toMatch(/passed/)
  })

  it("offers today in the picker, or the game's earlier day", () => {
    expect(earliestDay('', dec14)).toBe('2026-12-14')
    expect(earliestDay('2026-11-03', dec14)).toBe('2026-11-03')
    expect(earliestDay('2027-01-02', dec14)).toBe('2026-12-14')
  })
})
