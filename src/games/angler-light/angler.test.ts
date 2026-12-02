import { describe, expect, it } from 'vitest'
import { approach, clampToWater, SLOTS, slotsFor } from '@/games/angler-light/angler'

describe('Angler Light rules', () => {
  it('hides each fish in its own slot, in a new spread for each question', () => {
    const spread = slotsFor(4, 0)
    expect(new Set(spread).size).toBe(4)
    spread.forEach((s) => expect(SLOTS).toContain(s))
    expect(slotsFor(4, 0)).toEqual(spread)
    const spreads = new Set([0, 1, 2, 3, 4, 5].map((seed) => JSON.stringify(slotsFor(4, seed))))
    expect(spreads.size).toBeGreaterThan(1)
    expect(slotsFor(2, 7)).toHaveLength(2)
  })

  it('swims toward the target at a capped speed', () => {
    expect(approach(0, 100, 30)).toBe(30)
    expect(approach(100, 0, 30)).toBe(70)
    expect(approach(90, 100, 30)).toBe(100)
  })

  it('stays in the water', () => {
    const area = { left: 40, right: 760, top: 180, bottom: 560 }
    expect(clampToWater(0, 900, area)).toEqual({ x: 40, y: 560 })
    expect(clampToWater(400, 300, area)).toEqual({ x: 400, y: 300 })
  })
})
