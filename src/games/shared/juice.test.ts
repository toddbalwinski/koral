import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  JUICE_EVENTS,
  PARTICLE_BUDGET,
  POOL_SIZE,
  REDUCED_MAX_MS,
  comboTier,
  effectPlan,
} from '@/games/shared/juice'
import type { ComboTier, EffectPlan, JuiceEvent } from '@/games/shared/juice'
import { reducedMotion } from '@/games/shared/motion'

// context/game-design.md §4.
const TIERS: ComboTier[] = [0, 1, 2, 3]
const everyPlan = (reduced: boolean) =>
  JUICE_EVENTS.flatMap((event) =>
    TIERS.map((tier) => ({ event, tier, plan: effectPlan(event, tier, reduced) })),
  )

/** Every duration in a plan except pauses (the hit-pause and a pop-up's hold are not motion). */
function motionDurations(plan: EffectPlan): number[] {
  const found: number[] = []
  const walk = (value: unknown, key: string) => {
    const pause = ['hitPauseMs', 'stayMs', 'totalMs'].includes(key)
    if (typeof value === 'number' && /ms$/i.test(key) && !pause) found.push(value)
    else if (value && typeof value === 'object')
      for (const [k, v] of Object.entries(value)) walk(v, k)
  }
  walk(plan, '')
  return found
}

describe('comboTier (§4.1)', () => {
  it('is 0 below 3 in a row, then 1 from 3, 2 from 5, 3 from 8', () => {
    expect([0, 1, 2, 3, 4, 5, 7, 8, 20].map(comboTier)).toEqual([0, 0, 0, 1, 1, 2, 2, 3, 3])
  })
})

describe('effectPlan (§4.2)', () => {
  it('escalates correct answers with the tier', () => {
    const plans = TIERS.map((tier) => effectPlan('correct', tier, false))
    expect(plans.map((p) => p.hitPauseMs)).toEqual([60, 70, 80, 90])
    expect(plans.map((p) => p.particles?.count)).toEqual([10, 14, 18, 24])
    expect(plans.map((p) => p.popup?.scale)).toEqual([1, 1.15, 1.15, 1.15])
    expect(plans.every((p) => p.popup?.stayMs === 0)).toBe(true)
    expect(plans.every((p) => p.badge === 'check' && p.squash !== null)).toBe(true)
    expect(plans.every((p) => p.shake === null)).toBe(true)
  })

  it('never punishes a wrong answer with spectacle', () => {
    for (const event of ['wrong', 'timeout'] as JuiceEvent[]) {
      for (const tier of TIERS) {
        const plan = effectPlan(event, tier, false)
        expect(plan.shake).toBeNull()
        expect(plan.particles).toBeNull()
        expect(plan.hitPauseMs).toBe(0)
      }
    }
    expect(effectPlan('wrong', 2, false).badge).toBe('cross')
    expect(effectPlan('wrong', 2, false).combo).toEqual({ to: 0, ms: 200, yoyo: false })
  })

  it('shakes only on reaching tier 3 and on a perfect finish, and only lightly', () => {
    const shaking = everyPlan(false).filter((p) => p.plan.shake !== null)
    expect(shaking.map((p) => `${p.event}:${p.tier}`).sort()).toEqual(
      ['combo-up:3', 'perfect:0', 'perfect:1', 'perfect:2', 'perfect:3'].sort(),
    )
    for (const { plan } of shaking) expect(plan.shake!.intensity).toBeLessThanOrEqual(0.005)
  })

  it('punches the combo badge when the tier goes up', () => {
    expect(effectPlan('combo-up', 1, false).combo).toEqual({ to: 1.4, ms: 250, yoyo: true })
  })

  it('keeps every event within the particle budget and the pool', () => {
    expect(PARTICLE_BUDGET).toBeLessThanOrEqual(POOL_SIZE)
    for (const reduced of [false, true]) {
      for (const { plan } of everyPlan(reduced)) {
        expect(plan.particles?.count ?? 0).toBeLessThanOrEqual(PARTICLE_BUDGET)
      }
    }
  })

  it('finishes before the next prompt appears (§4.4)', () => {
    for (const reduced of [false, true]) {
      for (const tier of TIERS) {
        expect(effectPlan('correct', tier, reduced).totalMs).toBeLessThanOrEqual(700)
        for (const event of ['wrong', 'reveal', 'timeout'] as JuiceEvent[]) {
          expect(effectPlan(event, tier, reduced).totalMs).toBeLessThanOrEqual(1400)
        }
        for (const event of ['level-complete', 'perfect'] as JuiceEvent[]) {
          expect(effectPlan(event, tier, reduced).totalMs).toBeLessThanOrEqual(1500)
        }
      }
    }
  })

  it('totalMs covers every effect in the plan', () => {
    for (const { plan } of everyPlan(false)) {
      for (const ms of motionDurations(plan)) expect(plan.totalMs).toBeGreaterThanOrEqual(ms)
    }
  })

  it('is deterministic and returns a fresh plan each time', () => {
    for (const { event, tier, plan } of everyPlan(false)) {
      const again = effectPlan(event, tier, false)
      expect(again).toEqual(plan)
      expect(again).not.toBe(plan)
    }
  })
})

describe('reduced motion (§4.3)', () => {
  it('removes shake, particles, squash, wobble, and pulses', () => {
    for (const { plan } of everyPlan(true)) {
      expect(plan.shake).toBeNull()
      expect(plan.particles).toBeNull()
      expect(plan.squash).toBeNull()
      expect(plan.wobble).toBeNull()
      expect(plan.pulse).toBeNull()
    }
  })

  it('caps every tween at 150 ms and keeps pop-ups in place', () => {
    expect(REDUCED_MAX_MS).toBe(150)
    for (const { plan } of everyPlan(true)) {
      for (const ms of motionDurations(plan)) expect(ms).toBeLessThanOrEqual(REDUCED_MAX_MS)
      if (plan.popup) expect(plan.popup.risePx).toBe(0)
      // Held still long enough to read before it fades.
      if (plan.popup) expect(plan.popup.stayMs).toBe(450)
      if (plan.combo) expect(plan.combo.yoyo).toBe(false)
    }
  })

  it('keeps the hit-pause and the right/wrong badges', () => {
    expect(effectPlan('correct', 3, true).hitPauseMs).toBe(90)
    expect(effectPlan('correct', 0, true).badge).toBe('check')
    expect(effectPlan('wrong', 0, true).badge).toBe('cross')
  })
})

describe('reducedMotion()', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is false without a window (tests, server)', () => {
    expect(reducedMotion()).toBe(false)
  })
  it('follows prefers-reduced-motion', () => {
    const matchMedia = (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    })
    vi.stubGlobal('window', { matchMedia })
    expect(reducedMotion()).toBe(true)
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
    expect(reducedMotion()).toBe(false)
  })
})

// Scenes ask the kit for effects instead of calling Phaser's directly (§4).
describe('effects go through the kit', () => {
  const sources = import.meta.glob('/src/games/**/*.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>
  const KIT = ['/src/games/shared/juice.ts', '/src/games/shared/juiceRunner.ts']

  it('only the kit runner shakes the camera or emits particles', () => {
    const offenders = Object.entries(sources)
      .filter(([path]) => path !== '/src/games/shared/juiceRunner.ts' && !path.endsWith('.test.ts'))
      .filter(([, code]) => /\.shake\(|add\.particles\(|\.explode\(/.test(code))
      .map(([path]) => path)
    expect(offenders).toEqual([])
  })

  it('has no scene-specific code', () => {
    for (const path of KIT) {
      expect(sources[path]).toBeDefined()
      expect(sources[path]).not.toMatch(
        /target-shoot|fish-catch|boat-race|reef-runner|bubble-pop|pearl-drop|angler-light|reef-defense|puffer-launch/,
      )
    }
  })

  it('every game scene plays its feedback through the kit', () => {
    // The reef world is not a game (no answers to give feedback on); it follows reducedMotion() itself.
    const scenes = Object.entries(sources).filter(
      ([path]) => /Scene\.ts$/.test(path) && !path.includes('/reef-world/'),
    )
    expect(scenes.length).toBeGreaterThanOrEqual(5)
    for (const [path, code] of scenes) {
      if (path.endsWith('/shared/QuestionScene.ts')) {
        expect(code, path).toMatch(/effectPlan\(/)
        expect(code, path).toMatch(/createJuice\(/)
      } else {
        expect(code, path).toMatch(/this\.juice\.play\(/)
        // The old hand-rolled pop-up is gone; pop-ups come from plans.
        expect(code, path).not.toMatch(/floatText\(/)
      }
    }
  })

  it('every game scene respects reduced motion', () => {
    const scenes = Object.entries(sources).filter(
      ([path]) =>
        /Scene\.ts$/.test(path) && !path.includes('/shared/') && !path.includes('/reef-world/'),
    )
    for (const [path, code] of scenes) expect(code, path).toMatch(/this\.calm\b/)
  })

  it('matchMedia for reduced motion lives only in the shared helper', () => {
    const offenders = Object.entries(sources)
      .filter(([path]) => path !== '/src/games/shared/motion.ts' && !path.endsWith('.test.ts'))
      .filter(([, code]) => code.includes('prefers-reduced-motion'))
      .map(([path]) => path)
    expect(offenders).toEqual([])
  })
})
