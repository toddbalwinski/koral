import { describe, expect, it } from 'vitest'
import { BUBBLE_SPEED, fishSwimMs, stageOf, TARGET_SWAY } from '@/games/shared/twists'

describe('game twists', () => {
  it('splits a round into thirds', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => stageOf(i, 10))).toEqual([
      0, 0, 0, 0, 1, 1, 1, 2, 2, 2,
    ])
    expect(stageOf(0, 1)).toBe(0)
    expect(stageOf(5, 0)).toBe(0)
  })

  it('speeds the fish up with the streak, capped at four', () => {
    expect(fishSwimMs(5000, 0)).toBe(5000)
    expect(fishSwimMs(5000, 2)).toBe(4167)
    expect(fishSwimMs(5000, 4)).toBe(3571)
    expect(fishSwimMs(5000, 9)).toBe(3571)
  })

  it('starts calm and gets busier each stage', () => {
    expect(TARGET_SWAY[0]).toBe(0)
    expect(BUBBLE_SPEED[0]).toBe(1)
    expect(TARGET_SWAY[2]).toBeGreaterThan(TARGET_SWAY[1])
    expect(BUBBLE_SPEED[2]).toBeGreaterThan(BUBBLE_SPEED[1])
  })
})
