import { describe, expect, it } from 'vitest'
import {
  autoSpend,
  cellCenter,
  FISH,
  GRID,
  hitDamage,
  hurtReef,
  MAX_LEVEL,
  PADS,
  PATH,
  PATH_LENGTH,
  pickTarget,
  pointAt,
  reefOutcome,
  sellValue,
  TOWER_KINDS,
  towerStats,
  trailCells,
  upgradeCost,
  waveFor,
  within,
} from '@/games/reef-defense/defense'

function distanceToTrail(p: { x: number; y: number }) {
  let best = Infinity
  for (let d = 0; d <= PATH_LENGTH; d += 2) {
    const q = pointAt(d)
    best = Math.min(best, Math.hypot(q.x - p.x, q.y - p.y))
  }
  return best
}

describe('Reef Defense map', () => {
  it('swims the trail from start to reef, facing the way it goes', () => {
    expect(pointAt(0)).toMatchObject(PATH[0])
    expect(pointAt(0).angle).toBeCloseTo(Math.PI) // heading left
    expect(pointAt(PATH_LENGTH + 50)).toMatchObject(PATH[PATH.length - 1])
  })

  it('lays the trail as connected cells', () => {
    const cells = trailCells()
    for (let i = 1; i < cells.length; i++) {
      const [c0, r0] = cells[i - 1]
      const [c1, r1] = cells[i]
      expect(Math.abs(c1 - c0) + Math.abs(r1 - r0)).toBe(1)
    }
  })

  it('keeps every pad on the grid, off the trail, and in reach of it for every tower', () => {
    const trail = new Set(trailCells().map(([c, r]) => `${c},${r}`))
    for (const pad of PADS) {
      const col = (pad.x - GRID.x - 24) / 48
      const row = (pad.y - GRID.y - 24) / 48
      expect(col).toBeGreaterThanOrEqual(0)
      expect(col).toBeLessThan(GRID.cols)
      expect(row).toBeLessThan(GRID.rows)
      expect(trail.has(`${col},${row}`)).toBe(false)
      expect(cellCenter(col, row)).toEqual(pad)
      for (const kind of TOWER_KINDS) {
        expect(distanceToTrail(pad)).toBeLessThanOrEqual(towerStats(kind, 1).range)
      }
    }
  })
})

describe('Reef Defense towers', () => {
  it('grows each tower with its level', () => {
    for (const kind of TOWER_KINDS) {
      const [a, c] = [towerStats(kind, 1), towerStats(kind, 3)]
      expect(c.range).toBeGreaterThan(a.range)
      expect(c.cooldownMs).toBeLessThan(a.cooldownMs)
    }
    expect(towerStats('dart', 3).damage).toBe(2)
    expect(towerStats('net', 3).slow).toBeLessThan(towerStats('net', 1).slow)
  })

  it('prices upgrades and pays half back on a sale', () => {
    expect(upgradeCost('cannon', 1)).toBe(3)
    expect(upgradeCost('cannon', MAX_LEVEL)).toBeNull()
    expect(sellValue('rocket', 1)).toBe(2)
    expect(sellValue('dart', 3)).toBe(3)
  })

  it('lets armour blunt hits except rockets', () => {
    expect(hitDamage(1, 1, false)).toBe(1)
    expect(hitDamage(3, 1, false)).toBe(2)
    expect(hitDamage(4, 1, true)).toBe(4)
    expect(hitDamage(0, 0, false)).toBe(0)
  })

  it('aims at the fish furthest along, in range, and splashes around it', () => {
    const fish = [
      { id: 1, distance: 50, x: 10, y: 0 },
      { id: 2, distance: 90, x: 20, y: 0 },
      { id: 3, distance: 300, x: 500, y: 0 },
    ]
    expect(pickTarget({ x: 0, y: 0 }, 100, fish)?.id).toBe(2)
    expect(pickTarget({ x: 0, y: 0 }, 5, fish)).toBeNull()
    expect(within({ x: 15, y: 0 }, 6, fish).map((f) => f.id)).toEqual([1, 2])
  })
})

describe('Reef Defense waves and economy', () => {
  it('adds new fish kinds as waves go on, and a boss every fifth wave', () => {
    expect(waveFor(1).fish.every((f) => f === 'green')).toBe(true)
    expect(waveFor(2).fish).toContain('pink')
    expect(waveFor(3).fish).toContain('red')
    expect(waveFor(4).fish).toContain('eel')
    expect(waveFor(4).fish).not.toContain('puffer')
    expect(waveFor(5).fish.filter((f) => f === 'puffer')).toHaveLength(1)
    expect(waveFor(30).spacingMs).toBe(450)
    expect(FISH.red.splitsInto).toEqual(['orange', 'orange'])
  })

  it('spends pearls by itself for keyboard players', () => {
    const empty = { kind: null, level: 0 }
    expect(autoSpend([empty, empty], 2)).toEqual({ pad: 0, build: 'dart' })
    expect(autoSpend([empty], 1)).toBeNull()
    const built = [
      { kind: 'dart' as const, level: 2 },
      { kind: 'cannon' as const, level: 1 },
    ]
    expect(autoSpend(built, 3)).toEqual({ pad: 1, build: null })
    expect(autoSpend(built, 2)).toEqual({ pad: 0, build: null })
    expect(autoSpend([{ kind: 'dart', level: MAX_LEVEL }], 9)).toBeNull()
  })

  it('never takes the reef below zero, and says how it went', () => {
    expect(hurtReef(5, 8)).toBe(0)
    expect(reefOutcome(100, 3)).toMatch(/3 waves! Not a scratch/)
    expect(reefOutcome(72, 1)).toMatch(/1 wave! 72%/)
    expect(reefOutcome(0, 2)).toMatch(/got through/)
  })
})
