import { describe, expect, it } from 'vitest'
import {
  NO_LIMITS,
  draftFromLimits,
  limitsFromDraft,
  limitsProblem,
  opensAtFromDateInput,
  playLock,
} from './playLimits'

const now = new Date('2026-12-10T12:00:00Z')
const open = { opens_at: null, closes_at: null, max_attempts: null }

describe('playLock', () => {
  it('is open with no limits', () => {
    expect(playLock(open, 99, now)).toBeNull()
  })
  it('waits for the opening time', () => {
    expect(playLock({ ...open, opens_at: '2026-12-11T12:00:00Z' }, 0, now)).toMatch(/^Opens /)
    expect(playLock({ ...open, opens_at: '2026-12-09T12:00:00Z' }, 0, now)).toBeNull()
  })
  it('closes at the closing time', () => {
    expect(playLock({ ...open, closes_at: '2026-12-10T12:00:00Z' }, 0, now)).toBe('Closed')
    expect(playLock({ ...open, closes_at: '2026-12-10T12:00:01Z' }, 0, now)).toBeNull()
  })
  it('counts tries', () => {
    expect(playLock({ ...open, max_attempts: 2 }, 1, now)).toBeNull()
    expect(playLock({ ...open, max_attempts: 2 }, 2, now)).toBe('No tries left')
  })
})

describe('opensAtFromDateInput', () => {
  it('is the start of the local day', () => {
    const d = new Date(opensAtFromDateInput('2026-12-10')!)
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 10, 0])
    expect(opensAtFromDateInput('')).toBeNull()
  })
})

describe('limits draft', () => {
  it('round-trips and checks the order of days', () => {
    const draft = { opens: '2026-12-01', closes: '2026-12-05', tries: '3' }
    expect(draftFromLimits(limitsFromDraft(draft))).toEqual(draft)
    expect(limitsFromDraft(NO_LIMITS)).toEqual({
      opens_at: null,
      closes_at: null,
      max_attempts: null,
    })
    expect(limitsProblem(draft)).toBeNull()
    expect(limitsProblem({ ...draft, closes: '2026-11-30' })).toMatch(/closing day/)
  })
})
