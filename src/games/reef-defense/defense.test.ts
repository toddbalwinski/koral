import { describe, expect, it } from 'vitest'
import {
  REEF_EDGE,
  START_X,
  towerSlots,
  urchinColor,
  urchinDrift,
} from '@/games/reef-defense/defense'

describe('Reef Defense rules', () => {
  it('spreads 1-4 towers evenly right of the reef', () => {
    expect(towerSlots(1)).toEqual([489])
    expect(towerSlots(2)).toEqual([255, 722])
    expect(towerSlots(4)).toEqual([255, 411, 566, 722])
    for (const x of towerSlots(3)) expect(x).toBeGreaterThan(REEF_EDGE)
  })

  it('reaches the reef as a timer runs out', () => {
    expect(urchinDrift(20)).toEqual({ toX: REEF_EDGE, durationMs: 20_000 })
  })

  it('stops short of the reef without a timer', () => {
    const { toX } = urchinDrift(null)
    expect(toX).toBeGreaterThan(REEF_EDGE)
    expect(toX).toBeLessThan(START_X)
  })

  it('changes colour each wave', () => {
    expect(urchinColor(0)).not.toBe(urchinColor(1))
    expect(urchinColor(4)).toBe(urchinColor(0))
  })
})
