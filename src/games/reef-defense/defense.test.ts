import { describe, expect, it } from 'vitest'
import {
  autoSpot,
  hurtReef,
  MAX_LEVEL,
  PATH,
  PATH_LENGTH,
  pickTarget,
  pointAt,
  reefOutcome,
  SPOTS,
  towerStats,
  urchinColor,
  waveFor,
} from '@/games/reef-defense/defense'

function distanceToPath(p: { x: number; y: number }) {
  let best = Infinity
  for (let d = 0; d <= PATH_LENGTH; d += 2) {
    const q = pointAt(d)
    best = Math.min(best, Math.hypot(q.x - p.x, q.y - p.y))
  }
  return best
}

describe('Reef Defense rules', () => {
  it('walks the path from start to reef', () => {
    expect(pointAt(0)).toEqual(PATH[0])
    expect(pointAt(-5)).toEqual(PATH[0])
    expect(pointAt(PATH_LENGTH + 100)).toEqual(PATH[PATH.length - 1])
    expect(pointAt(110)).toEqual({ x: 730, y: 200 })
  })

  it('keeps tower spots off the path but within reach of it', () => {
    for (const spot of SPOTS) {
      const d = distanceToPath(spot)
      expect(d).toBeGreaterThan(40)
      expect(d).toBeLessThan(towerStats(1).range)
    }
  })

  it('makes towers stronger as they level up', () => {
    const [a, b, c] = [1, 2, 3].map(towerStats)
    expect(b.range).toBeGreaterThan(a.range)
    expect(c.cooldownMs).toBeLessThan(b.cooldownMs)
    expect(c.damage).toBeGreaterThan(a.damage)
    expect(towerStats(9)).toEqual(c)
  })

  it('grows waves, capped, with a boss after a Big question', () => {
    expect(waveFor(0, false).urchins).toHaveLength(2)
    expect(waveFor(20, false).urchins).toHaveLength(6)
    expect(waveFor(20, false).urchins[0].speed).toBe(70)
    expect(waveFor(4, false).urchins.some((u) => u.boss)).toBe(false)
    const big = waveFor(4, true).urchins
    expect(big.filter((u) => u.boss)).toHaveLength(1)
    expect(big.at(-1)!.hp).toBeGreaterThan(big[0].hp)
  })

  it('fires at the urchin furthest along, in range', () => {
    const at = { x: 0, y: 0 }
    const urchins = [
      { id: 1, distance: 50, x: 10, y: 0 },
      { id: 2, distance: 90, x: 20, y: 0 },
      { id: 3, distance: 300, x: 500, y: 0 },
    ]
    expect(pickTarget(at, 100, urchins)?.id).toBe(2)
    expect(pickTarget(at, 5, urchins)).toBeNull()
  })

  it('auto-builds nearest the reef, then upgrades the lowest tower', () => {
    expect(autoSpot([0, 0, 0, 0, 0])).toBe(0)
    expect(autoSpot([1, 0, 0, 0, 0])).toBe(1)
    expect(autoSpot([2, 1, 1, 1, 1])).toBe(1)
    expect(autoSpot([MAX_LEVEL, MAX_LEVEL, MAX_LEVEL, MAX_LEVEL, MAX_LEVEL])).toBe(-1)
  })

  it('never takes the reef below zero, and says how it went', () => {
    expect(hurtReef(5, 8)).toBe(0)
    expect(reefOutcome(100)).toMatch(/Not a scratch/)
    expect(reefOutcome(72)).toMatch(/72%/)
    expect(reefOutcome(0)).toMatch(/got through/)
  })

  it('changes colour each wave', () => {
    expect(urchinColor(0)).not.toBe(urchinColor(1))
    expect(urchinColor(4)).toBe(urchinColor(0))
  })
})
