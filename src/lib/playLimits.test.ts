import { describe, expect, it } from 'vitest'
import {
  NO_LIMITS,
  draftFromLimits,
  limitsFromDraft,
  limitsProblem,
  lockMessage,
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

describe('lockMessage', () => {
  it('says why in a sentence for every lock', () => {
    expect(lockMessage('Closed')).toMatch(/^It's closed/)
    expect(lockMessage('Opens Oct 30')).toBe('It opens Oct 30.')
    expect(lockMessage('No tries left')).toMatch(/all your tries/)
    expect(lockMessage('Put away')).toMatch(/put this game away/)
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
    const nov = new Date(2026, 10, 1)
    expect(limitsProblem(draft, NO_LIMITS, nov)).toBeNull()
    expect(limitsProblem({ ...draft, closes: '2026-11-30' }, NO_LIMITS, nov)).toMatch(
      /closing day must be on or after/,
    )
    for (const tries of ['1', '20', ' 3 ', ''])
      expect(limitsProblem({ ...draft, tries }, NO_LIMITS, nov)).toBeNull()
    for (const tries of ['0', '-5', '21', '2.5', 'e'])
      expect(limitsProblem({ ...draft, tries }, NO_LIMITS, nov)).toMatch(
        /whole number from 1 to 20/,
      )
  })

  it('refuses a closing day that has passed, unless the game already had it', () => {
    const draft = { opens: '', closes: '2026-12-05', tries: '' }
    const dec10 = new Date(2026, 11, 10)
    expect(limitsProblem(draft, NO_LIMITS, dec10)).toMatch(/closing day has already passed/)
    expect(limitsProblem(draft, draft, dec10)).toBeNull()
    expect(limitsProblem({ ...draft, closes: '2026-12-10' }, NO_LIMITS, dec10)).toBeNull()
  })
})
