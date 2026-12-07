// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { markTourSeen, placeCard, tourSeen } from '@/lib/tour'

const view = { width: 1280, height: 800 }
const card = { width: 320, height: 180 }

describe('placeCard', () => {
  it('puts the card below a target near the top, centred on it', () => {
    expect(placeCard({ top: 100, left: 400, width: 200, height: 40 }, card, view)).toEqual({
      top: 154,
      left: 340,
      side: 'below',
    })
  })

  it('goes above a target near the bottom', () => {
    const p = placeCard({ top: 700, left: 400, width: 200, height: 40 }, card, view)
    expect(p.side).toBe('above')
    expect(p.top).toBe(700 - 14 - 180)
  })

  it('goes beside a target as tall as the screen', () => {
    expect(placeCard({ top: 0, left: 0, width: 260, height: 800 }, card, view).side).toBe('right')
    expect(placeCard({ top: 0, left: 1000, width: 280, height: 800 }, card, view).side).toBe('left')
  })

  it('stays on screen when nothing fits', () => {
    const p = placeCard({ top: 0, left: 0, width: 1280, height: 800 }, card, view)
    expect(p.side).toBe('over')
    expect(p.left).toBeGreaterThanOrEqual(12)
    expect(p.left + card.width).toBeLessThanOrEqual(1280 - 12)
    expect(p.top + card.height).toBeLessThanOrEqual(800 - 12)
  })

  it('clamps a card under a target at the right edge', () => {
    const p = placeCard({ top: 10, left: 1240, width: 30, height: 30 }, card, view)
    expect(p.left).toBe(1280 - 320 - 12)
  })
})

describe('tourSeen', () => {
  afterEach(() => localStorage.clear())

  it('remembers a finished tour per id', () => {
    expect(tourSeen('teacher')).toBe(false)
    markTourSeen('teacher')
    expect(tourSeen('teacher')).toBe(true)
    expect(tourSeen('student')).toBe(false)
  })
})
