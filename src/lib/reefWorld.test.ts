import { describe, expect, it } from 'vitest'
import {
  DISTRICTS,
  PLOTS,
  PLOT_FOOTPRINT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  classCap,
  districtAt,
} from '@/lib/reefWorld'

describe('reef world layout', () => {
  it('caps a class at 5 per student, between 40 and 200', () => {
    expect([1, 10, 100].map(classCap)).toEqual([40, 50, 200])
  })

  it('fits nine non-overlapping districts in the world', () => {
    expect(DISTRICTS).toHaveLength(9)
    for (const d of DISTRICTS) {
      expect(d.x + d.w).toBeLessThanOrEqual(WORLD_WIDTH)
      expect(d.y + d.h).toBeLessThanOrEqual(WORLD_HEIGHT)
    }
    expect(new Set(DISTRICTS.map((d) => `${d.x},${d.y}`)).size).toBe(9)
  })

  it('puts every plot inside its district, whole footprint included', () => {
    expect(new Set(PLOTS.map((p) => p.id)).size).toBe(PLOTS.length)
    for (const p of PLOTS) {
      const d = DISTRICTS.find((d) => d.id === p.district)!
      const half = PLOT_FOOTPRINT[p.size] / 2
      expect(p.x - half).toBeGreaterThanOrEqual(d.x)
      expect(p.x + half).toBeLessThanOrEqual(d.x + d.w)
      expect(p.y - half).toBeGreaterThanOrEqual(d.y)
      expect(p.y + half).toBeLessThanOrEqual(d.y + d.h)
      expect(districtAt(p.x, p.y)).toBe(p.district)
    }
  })

  it('never lets two plots overlap', () => {
    for (const a of PLOTS) {
      for (const b of PLOTS) {
        if (a.id >= b.id) continue
        const reach = (PLOT_FOOTPRINT[a.size] + PLOT_FOOTPRINT[b.size]) / 2
        expect(
          Math.abs(a.x - b.x) >= reach || Math.abs(a.y - b.y) >= reach,
          `${a.id} ${b.id}`,
        ).toBe(true)
      }
    }
  })

  it('gives every district except Home 2 large, 2 medium and 4 small plots', () => {
    for (const d of DISTRICTS.filter((d) => d.id !== 'home')) {
      const sizes = PLOTS.filter((p) => p.district === d.id).map((p) => p.size)
      expect(sizes.filter((s) => s === 'large')).toHaveLength(2)
      expect(sizes.filter((s) => s === 'medium')).toHaveLength(2)
      expect(sizes.filter((s) => s === 'small')).toHaveLength(4)
    }
  })

  it('leaves the middle of Home Reef free for the moved-in old items', () => {
    const home = DISTRICTS.find((d) => d.id === 'home')!
    for (const p of PLOTS.filter((p) => p.district === 'home')) {
      const half = PLOT_FOOTPRINT[p.size] / 2
      const inMiddle =
        p.x + half > home.x + 550 &&
        p.x - half < home.x + 1450 &&
        p.y + half > home.y + 250 &&
        p.y - half < home.y + 750
      expect(inMiddle, p.id).toBe(false)
    }
  })
})
