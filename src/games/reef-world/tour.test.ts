import { describe, expect, it } from 'vitest'
import { autoSwimTo, startFish, stepFish } from '@/games/reef-world/swim'
import { tourRoute } from '@/games/reef-world/tour'
import { DISTRICTS, districtAt } from '@/lib/reefWorld'

describe('tourRoute', () => {
  it('visits every district exactly once and ends at Home Reef', () => {
    const route = tourRoute(DISTRICTS)
    const visited = route.map((stop) => districtAt(stop.x, stop.y))
    expect(visited).toHaveLength(9)
    expect(new Set(visited).size).toBe(9)
    expect(visited.at(-1)).toBe('home')
    route.forEach((stop) => expect(stop.dwellMs).toBeGreaterThan(0))
  })

  it('goes round the ring in order, so each hop is to a neighbouring district', () => {
    const route = tourRoute(DISTRICTS)
    for (let i = 1; i < route.length - 1; i++) {
      const hop = Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y)
      expect(hop).toBeLessThanOrEqual(2000 + 1)
    }
  })
})

describe('autoSwimTo', () => {
  const swimTo = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    let f = startFish(from.x, from.y)
    let turns = 0
    let lastSign = 0
    for (let t = 0; t < 20_000; t += 16) {
      f = stepFish(f, autoSwimTo(f, to), 16)
      const sign = Math.sign(Math.round(f.vx))
      if (sign !== 0 && lastSign !== 0 && sign !== lastSign) turns++
      if (sign !== 0) lastSign = sign
      if (Math.hypot(f.x - to.x, f.y - to.y) < 20 && Math.hypot(f.vx, f.vy) < 5)
        return { f, turns, ms: t }
    }
    return { f, turns, ms: Infinity }
  }

  it('reaches the target and settles there without looping round it', () => {
    const { ms, turns } = swimTo({ x: 3000, y: 1500 }, { x: 4200, y: 900 })
    expect(ms).toBeLessThan(20_000)
    expect(turns).toBeLessThanOrEqual(1)
  })

  it('asks for nothing once it has arrived', () => {
    expect(autoSwimTo(startFish(100, 100), { x: 110, y: 105 })).toEqual({
      dx: 0,
      dy: 0,
      dash: false,
    })
  })
})
