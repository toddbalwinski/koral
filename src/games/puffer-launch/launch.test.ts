import { describe, expect, it } from 'vitest'
import {
  aimedCastle,
  aimedTarget,
  aimPoint,
  ELEVATION,
  FLOOR_H,
  flightPeak,
  LAYOUTS,
  layoutSlots,
  pickLayout,
  pullToward,
  arcPeak,
  arcPoint,
  castleXs,
  clampPull,
  demoPose,
  DEMO_MS,
  fitScale,
  flightMs,
  landingVelocity,
  MAX_PULL,
  MIN_PULL,
  msUntil,
  PULL_DIR,
  pullFor,
} from '@/games/puffer-launch/launch'

const XS = castleXs(4, 480, 150)

describe('Puffer Launch rules', () => {
  it('spaces the castles evenly around the centre', () => {
    expect(XS).toEqual([255, 405, 555, 705])
    expect(castleXs(2, 480, 150)).toEqual([405, 555])
    expect(castleXs(3, 480, 150)).toEqual([330, 480, 630])
  })

  it('keeps the pull within reach of the sling', () => {
    expect(clampPull(-30, 40)).toEqual({ x: -30, y: 40 })
    const far = clampPull(-300, 400)
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(MAX_PULL)
    expect(far.x / far.y).toBeCloseTo(-300 / 400)
  })

  it('never answers on a tiny or forward pull', () => {
    expect(aimedCastle(-MIN_PULL + 1, 0, XS)).toBeNull()
    expect(aimedCastle(60, 0, XS)).toBeNull()
    expect(aimedCastle(0, 80, XS)).toBeNull()
    expect(aimedCastle(-80, 0, [])).toBeNull()
  })

  it('aims farther the harder you pull, always at exactly one castle', () => {
    expect(aimedCastle(-MIN_PULL, 0, XS)).toBe(0)
    expect(aimedCastle(-MAX_PULL, 0, XS)).toBe(3)
    expect(aimedCastle(-200, -200, XS)).toBe(3)
    const picks = Array.from({ length: 91 }, (_, i) => aimedCastle(-(MIN_PULL + i), 10, XS))
    expect(new Set(picks)).toEqual(new Set([0, 1, 2, 3]))
    // Never skips back to a nearer castle as the pull grows.
    for (let i = 1; i < picks.length; i++) expect(picks[i]!).toBeGreaterThanOrEqual(picks[i - 1]!)
  })

  it('keyboard aiming pulls exactly enough for each castle', () => {
    for (const count of [2, 3, 4]) {
      const xs = castleXs(count, 480, 150)
      for (let i = 0; i < count; i++) expect(aimedCastle(-pullFor(i, count), 0, xs)).toBe(i)
    }
  })

  it('flies in an arc from the sling to the castle', () => {
    const from = { x: 120, y: 385 }
    const to = { x: 555, y: 345 }
    expect(arcPoint(from, to, 150, 0)).toEqual(from)
    expect(arcPoint(from, to, 150, 1)).toEqual(to)
    const top = arcPoint(from, to, 150, 0.5)
    expect(top.x).toBeCloseTo(337.5)
    expect(top.y).toBeCloseTo(365 - 150)
  })

  it('lands quickly, and waits only while still flying', () => {
    expect(flightMs(0)).toBe(320)
    expect(flightMs(600)).toBe(560)
    expect(msUntil(1500, 1200)).toBe(300)
    expect(msUntil(1500, 1600)).toBe(0)
    expect(msUntil(0, 5000)).toBe(0)
  })

  it('arcs higher over farther castles', () => {
    expect(arcPeak(200)).toBe(110)
    expect(arcPeak(600)).toBeGreaterThan(arcPeak(200))
  })

  it('hands the physics world the speed the puffer lands with', () => {
    const from = { x: 100, y: 400 }
    const to = { x: 400, y: 400 }
    const v = landingVelocity(from, to, 50, 1000, 100)
    // 300 px across and 4 x 50 px down per flight, per 1/60 s step.
    expect(v.x).toBeCloseTo(5)
    expect(v.y).toBeCloseTo(200 / 60)
    // A small step along the arc just before landing points the same way.
    const before = arcPoint(from, to, 50, 0.999)
    expect((to.y - before.y) / (to.x - before.x)).toBeCloseTo(v.y / v.x, 2)
    const capped = landingVelocity(from, to, 50, 100, 16)
    expect(Math.hypot(capped.x, capped.y)).toBeCloseTo(16)
  })

  it('fits answer labels on their sign without ever enlarging them', () => {
    expect(fitScale(50, 30, 100, 40)).toBe(1)
    expect(fitScale(200, 30, 100, 40)).toBe(0.5)
    expect(fitScale(80, 80, 100, 40)).toBe(0.5)
  })

  describe('tutorial demo', () => {
    const short = pullFor(0, 4)
    const long = pullFor(3, 4)
    const xs = castleXs(4, 556, 122)
    const aimAt = (pull: number) => aimedCastle(PULL_DIR.x * pull, PULL_DIR.y * pull, xs)

    it('pulls back to the nearest castle, then farther to the farthest, then launches', () => {
      expect(demoPose(0, short, long).pull).toBeNull()
      expect(demoPose(1800, short, long).pull).toBe(short)
      expect(aimAt(short)).toBe(0)
      expect(demoPose(3100, short, long).pull).toBe(long)
      expect(aimAt(long)).toBe(3)
      const launched = demoPose(3600, short, long)
      expect(launched.pull).toBeNull()
      expect(launched.flight!.t).toBeGreaterThan(0)
      expect(demoPose(DEMO_MS - 1, short, long).flight).toBeNull()
    })

    it('keeps the hand on the puffer while pulling and loops smoothly', () => {
      const pose = demoPose(2500, short, long)
      expect(pose.hand.x).toBeCloseTo(PULL_DIR.x * pose.pull!)
      expect(pose.hand.y).toBeCloseTo(PULL_DIR.y * pose.pull!)
      expect(pose.hand.pressed).toBe(true)
      expect(demoPose(DEMO_MS + 1800, short, long)).toEqual(demoPose(1800, short, long))
      // The pull never goes past the longest pull, nor backwards.
      let last = 0
      for (let ms = 700; ms < 3300; ms += 50) {
        const pull = demoPose(ms, short, long).pull!
        expect(pull).toBeGreaterThanOrEqual(last)
        expect(pull).toBeLessThanOrEqual(long)
        last = pull
      }
    })
  })

  describe('layouts', () => {
    const GROUND = 490

    it('puts the answers in a row, stacked in a tower, or on rising steps', () => {
      const row = layoutSlots('row', 4, GROUND)
      expect(new Set(row.map((s) => s.y))).toEqual(new Set([GROUND]))
      const tower = layoutSlots('tower', 4, GROUND)
      expect(new Set(tower.map((s) => s.x)).size).toBe(1)
      expect(tower.map((s) => s.y)).toEqual([0, 1, 2, 3].map((i) => GROUND - FLOOR_H * (i + 0.5)))
      expect(tower.every((s) => s.column === 0)).toBe(true)
      const steps = layoutSlots('steps', 4, GROUND)
      for (let i = 1; i < 4; i++) {
        // Each step is farther and higher, so a flight to it passes over the lower ones.
        expect(steps[i].x).toBeGreaterThan(steps[i - 1].x)
        expect(steps[i].y).toBeLessThan(steps[i - 1].y)
      }
    })

    it('takes turns, starting with a row, and skips layouts the answers are too long for', () => {
      const all = { row: true, tower: true, steps: true }
      expect([0, 1, 2, 3].map((n) => pickLayout(n, all))).toEqual(['row', 'tower', 'steps', 'row'])
      const noSteps = { row: true, tower: true, steps: false }
      expect([0, 1, 2].map((n) => pickLayout(n, noSteps))).toEqual(['row', 'tower', 'row'])
      expect(pickLayout(5, { row: true, tower: false, steps: false })).toBe('row')
    })

    it('aims higher the lower you pull, and farther the longer you pull', () => {
      const level = aimPoint(-60, 0)!
      const low = aimPoint(-40, 50)!
      expect(low.v).toBeGreaterThan(level.v)
      expect(aimPoint(-90, 0)!.u).toBeGreaterThan(level.u)
      expect(aimPoint(-60, -60 * Math.tan(-ELEVATION.low) - 30)!.v).toBe(0)
      expect(aimPoint(20, 40)).toBeNull()
      expect(aimPoint(-10, 5)).toBeNull()
    })

    it('a row aims exactly as before', () => {
      const row = layoutSlots('row', 4, GROUND)
      const xs = row.map((s) => s.x)
      for (let pull = 20; pull <= 120; pull += 5) {
        for (const dy of [-20, 0, 30])
          expect(aimedTarget(-pull, dy, row)).toBe(aimedCastle(-pull, dy, xs))
      }
    })

    it('in a tower, the pull angle picks the floor whatever its length', () => {
      const tower = layoutSlots('tower', 4, GROUND)
      expect(aimedTarget(-60, 0, tower)).toBe(0)
      expect(aimedTarget(-40, 60, tower)).toBe(3)
      expect(aimedTarget(-60, 90, tower)).toBe(3)
      expect(aimedTarget(-90, 60, tower)).toBe(2)
    })

    it('keyboard aiming reaches every answer in every layout, and every pull hits one', () => {
      for (const kind of LAYOUTS) {
        for (const count of [2, 3, 4]) {
          const slots = layoutSlots(kind, count, GROUND)
          for (let i = 0; i < count; i++) {
            const pull = pullToward(i, slots)
            expect(aimedTarget(pull.x, pull.y, slots), `${kind} ${count} #${i}`).toBe(i)
          }
          for (let a = -0.3; a < 1.3; a += 0.1) {
            const hit = aimedTarget(-Math.cos(a) * 70, Math.sin(a) * 70, slots)
            expect(hit).not.toBeNull()
          }
        }
      }
    })

    it('keeps high flights below the prompt', () => {
      const from = { x: 128, y: 418 }
      const top = layoutSlots('tower', 4, GROUND)[3]
      const peak = flightPeak(from, top)
      const highest = Math.min(
        ...Array.from({ length: 21 }, (_, i) => arcPoint(from, top, peak, i / 20).y),
      )
      // The prompt box ends at y 135.
      expect(highest).toBeGreaterThan(180)
      // A low, far flight keeps its usual arc.
      const far = { x: 700, y: 404 }
      expect(flightPeak(from, far)).toBe(arcPeak(572))
    })
  })
})
