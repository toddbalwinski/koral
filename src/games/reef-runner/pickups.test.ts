import { describe, expect, it } from 'vitest'
import { nextPickup, pearlLine, touch } from '@/games/reef-runner/pickups'

const seq = (...values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}

describe('Reef Runner pickups', () => {
  it('picks a lane in range and mostly pearls', () => {
    expect(nextPickup(seq(0.99, 0.9), 3, null)).toEqual({ lane: 2, kind: 'pearl' })
    expect(nextPickup(seq(0, 0.1, 0.2), 2, null)).toEqual({ lane: 0, kind: 'eel' })
    expect(nextPickup(seq(0, 0.1, 0.8), 2, null)).toEqual({ lane: 0, kind: 'puffer' })
  })

  it('never puts two hazards in a row in the same lane', () => {
    expect(nextPickup(seq(0, 0.1, 0.2), 2, { lane: 0, kind: 'eel' }).kind).toBe('pearl')
    expect(nextPickup(seq(0.9, 0.1, 0.2), 2, { lane: 0, kind: 'eel' }).kind).toBe('eel')
  })

  it('counts pearls and knocks one loose on a hazard, never below zero', () => {
    expect(touch(2, 'pearl')).toBe(3)
    expect(touch(2, 'eel')).toBe(1)
    expect(touch(0, 'puffer')).toBe(0)
    expect(pearlLine(1)).toBe('1 pearl collected')
    expect(pearlLine(4)).toBe('4 pearls collected')
  })
})
