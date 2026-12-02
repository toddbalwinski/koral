import { describe, expect, it } from 'vitest'
import { feedLine, newSince } from '@/lib/reefFeed'
import type { ReefPlacement } from '@/lib/reef'

const at = (iso: string, over: Partial<ReefPlacement> = {}): ReefPlacement => ({
  id: iso,
  itemId: 'yoga-studio',
  x: 1,
  y: 1,
  level: 1,
  addedBy: 'Maya C.', // as class_reef_items() gives it
  mine: false,
  spent: 180,
  plotId: 'wellness-grotto-1',
  changedAt: iso,
  cheers: 0,
  cheeredToday: false,
  ...over,
})

describe('newSince', () => {
  const items = [at('2026-11-01T10:00:00Z'), at('2026-11-05T10:00:00Z'), at('2026-11-09T10:00:00Z')]

  it('shows nothing on a first visit, so the feed is not flooded', () => {
    expect(newSince(items, null)).toEqual([])
  })

  it('lists what was added or upgraded after the last visit, newest first', () => {
    const fresh = newSince(items, new Date('2026-11-04T00:00:00Z'))
    expect(fresh.map((p) => p.changedAt)).toEqual(['2026-11-09T10:00:00Z', '2026-11-05T10:00:00Z'])
  })

  it("leaves out the student's own changes", () => {
    expect(newSince([at('2026-11-09T10:00:00Z', { mine: true })], new Date('2026-11-01'))).toEqual(
      [],
    )
  })
})

describe('feedLine', () => {
  it("says who added what, by the server's short name", () => {
    expect(feedLine(at('x'))).toBe('Maya C. added a yoga studio')
    expect(feedLine(at('x', { addedBy: 'A classmate' }))).toBe('A classmate added a yoga studio')
  })
  it('says "a classmate" when the student has left', () => {
    expect(feedLine(at('x', { addedBy: null }))).toBe('A classmate added a yoga studio')
  })
  it('says when something grew', () => {
    expect(feedLine(at('x', { level: 3 }))).toBe('The yoga studio grew to level 3')
  })
  it('uses "an" before a vowel', () => {
    expect(feedLine(at('x', { itemId: 'octopus' }))).toBe('Maya C. added an octopus')
  })
})
