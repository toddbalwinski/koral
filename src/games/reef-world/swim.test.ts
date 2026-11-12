import { describe, expect, it } from 'vitest'
import { WORLD_HEIGHT, WORLD_WIDTH } from '@/lib/reefWorld'
import { MAX_SPEED, cameraTarget, startFish, stepFish } from '@/games/reef-world/swim'
import type { FishState, Intent } from '@/games/reef-world/swim'

const none: Intent = { dx: 0, dy: 0, dash: false }
const run = (f: FishState, intent: Intent, ms: number, step = 16): FishState => {
  for (let t = 0; t < ms; t += step) f = stepFish(f, intent, step)
  return f
}
const speed = (f: FishState) => Math.hypot(f.vx, f.vy)

describe('stepFish', () => {
  it('stays inside the world, whichever way it swims', () => {
    for (const [dx, dy] of [
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]) {
      const f = run(startFish(WORLD_WIDTH / 2, WORLD_HEIGHT / 2), { dx, dy, dash: true }, 60_000)
      expect(f.x).toBeGreaterThanOrEqual(0)
      expect(f.x).toBeLessThanOrEqual(WORLD_WIDTH)
      expect(f.y).toBeGreaterThanOrEqual(0)
      expect(f.y).toBeLessThanOrEqual(WORLD_HEIGHT)
    }
  })

  it('drifts to a stop within two seconds of letting go', () => {
    const fast = run(startFish(3000, 1500), { dx: 1, dy: 0, dash: true }, 600)
    expect(speed(fast)).toBeGreaterThan(MAX_SPEED)
    expect(speed(run(fast, none, 2000))).toBeLessThan(1)
  })

  it('ignores a dash during its cooldown, and allows it again after', () => {
    const dash: Intent = { dx: 1, dy: 0, dash: true }
    let f = run(startFish(3000, 1500), dash, 16)
    expect(f.dashMs).toBeGreaterThan(0)
    f = run(f, { dx: 1, dy: 0, dash: false }, 500) // dash over, still cooling down
    expect(f.dashMs).toBe(0)
    expect(stepFish(f, dash, 16).dashMs).toBe(0)
    f = run(f, { dx: 1, dy: 0, dash: false }, 1500)
    expect(stepFish(f, dash, 16).dashMs).toBeGreaterThan(0)
  })

  it('swims no faster diagonally than straight', () => {
    const straight = run(startFish(3000, 1500), { dx: 1, dy: 0, dash: false }, 3000)
    const diagonal = run(startFish(3000, 1500), { dx: 1, dy: 1, dash: false }, 3000)
    expect(speed(diagonal)).toBeLessThanOrEqual(speed(straight) * 1.01)
  })

  it('faces the way it swims', () => {
    expect(run(startFish(3000, 1500), { dx: -1, dy: 0, dash: false }, 500).facing).toBe(-1)
    expect(run(startFish(3000, 1500), { dx: 1, dy: 0, dash: false }, 500).facing).toBe(1)
  })
})

describe('cameraTarget', () => {
  it('looks ahead of the fish and zooms out with speed, within 0.8 to 1', () => {
    const still = cameraTarget(startFish(3000, 1500))
    expect(still).toEqual({ x: 3000, y: 1500, zoom: 1 })
    const fast = run(startFish(3000, 1500), { dx: 1, dy: 0, dash: true }, 600)
    const t = cameraTarget(fast)
    expect(t.x).toBeGreaterThan(fast.x)
    expect(t.zoom).toBeGreaterThanOrEqual(0.8)
    expect(t.zoom).toBeLessThan(1)
  })
})
