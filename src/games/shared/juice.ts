// Game feel as data (context/game-design.md §4). `effectPlan` says which effects an event gets;
// juiceRunner.ts plays a plan in a scene. No Phaser here, so the rules are unit-tested.

/** Something that happened in a game that deserves feedback. */
export type JuiceEvent =
  | 'correct'
  /** The combo tier just went up (pass the new tier). */
  | 'combo-up'
  | 'wrong'
  /** The right choice is shown after a wrong answer or a timeout. */
  | 'reveal'
  | 'timeout'
  | 'level-complete'
  /** Level complete with every answer right. */
  | 'perfect'

export const JUICE_EVENTS: readonly JuiceEvent[] = [
  'correct',
  'combo-up',
  'wrong',
  'reveal',
  'timeout',
  'level-complete',
  'perfect',
]

export type ComboTier = 0 | 1 | 2 | 3

/** Most particles one event may spawn. */
export const PARTICLE_BUDGET = 24
/** Particles a scene's pool holds (one emitter per scene). */
export const POOL_SIZE = 32
/** With reduced motion, no tween runs longer than this. */
export const REDUCED_MAX_MS = 150

/** Combo tier for a streak of right answers in a row: 3, 5, and 8 start tiers 1-3. */
export function comboTier(streak: number): ComboTier {
  if (streak >= 8) return 3
  if (streak >= 5) return 2
  if (streak >= 3) return 1
  return 0
}

export type EffectPlan = {
  /** Freeze before the squash, so the hit lands. Kept with reduced motion. */
  hitPauseMs: number
  /** Squash the chosen object to this scale, then stretch back. */
  squash: { scaleX: number; scaleY: number; inMs: number; outMs: number } | null
  /** Shake the chosen object sideways. */
  wobble: { px: number; swings: number; ms: number } | null
  /** Grow and shrink the object `times` times; each pulse takes `ms`. */
  pulse: { scale: number; times: number; ms: number } | null
  /** Tween the combo badge to `to` (0 hides it); `yoyo` makes it a punch. */
  combo: { to: number; ms: number; yoyo: boolean } | null
  /** The floating score text: held still for `stayMs`, then rises and fades over `ms`. */
  popup: { scale: number; risePx: number; stayMs: number; ms: number } | null
  /** A notice or title popping in ("Time's up!", "Level complete!"). */
  banner: { ms: number } | null
  particles: {
    count: number
    kind: 'burst' | 'ring' | 'confetti'
    tints: number[]
    lifespanMs: number
  } | null
  shake: { intensity: number; ms: number } | null
  /** ✓ or ✗ beside the choice, so feedback never relies on colour alone. */
  badge: 'check' | 'cross' | null
  /** When every effect in the plan has finished. */
  totalMs: number
}

const GREEN = 0x2ecc71
const WHITE = 0xffffff
const GOLD = 0xffc94d
const CONFETTI = [0xffc94d, 0xff7f6e, 0x8f7bff, 0x4fd1a5, 0xffffff]

function empty(): EffectPlan {
  return {
    hitPauseMs: 0,
    squash: null,
    wobble: null,
    pulse: null,
    combo: null,
    popup: null,
    banner: null,
    particles: null,
    shake: null,
    badge: null,
    totalMs: 0,
  }
}

function fullPlan(event: JuiceEvent, tier: ComboTier): EffectPlan {
  const plan = empty()
  switch (event) {
    case 'correct':
      plan.hitPauseMs = [60, 70, 80, 90][tier]
      plan.squash = { scaleX: 1.25, scaleY: 0.8, inMs: 90, outMs: 180 }
      plan.popup = { scale: tier === 0 ? 1 : 1.15, risePx: 50, stayMs: 0, ms: 600 }
      plan.particles = {
        count: [10, 14, 18, 24][tier],
        kind: tier === 3 ? 'ring' : 'burst',
        tints: tier >= 2 ? [GREEN, GOLD] : [GREEN, WHITE],
        lifespanMs: 500,
      }
      plan.badge = 'check'
      break
    case 'combo-up':
      if (tier === 0) break
      plan.combo = { to: 1.4, ms: 250, yoyo: true }
      if (tier === 3) plan.shake = { intensity: 0.004, ms: 150 }
      break
    case 'wrong':
      plan.wobble = { px: 8, swings: 4, ms: 250 }
      plan.combo = { to: 0, ms: 200, yoyo: false }
      plan.badge = 'cross'
      break
    case 'reveal':
      plan.pulse = { scale: 1.12, times: 2, ms: 300 }
      plan.badge = 'check'
      break
    case 'timeout':
      plan.banner = { ms: 200 }
      plan.combo = { to: 0, ms: 200, yoyo: false }
      break
    case 'level-complete':
    case 'perfect':
      plan.banner = { ms: 450 }
      plan.particles = { count: 24, kind: 'confetti', tints: CONFETTI, lifespanMs: 1200 }
      if (event === 'perfect') plan.shake = { intensity: 0.005, ms: 200 }
      break
  }
  return plan
}

/** Motion off: no shake, particles, squash, wobble, or pulses; short tweens; badges stay. */
function calm(plan: EffectPlan): EffectPlan {
  const cap = (ms: number) => Math.min(ms, REDUCED_MAX_MS)
  return {
    ...plan,
    squash: null,
    wobble: null,
    pulse: null,
    particles: null,
    shake: null,
    // The badge fades in or out instead of punching.
    combo: plan.combo && { to: plan.combo.to === 0 ? 0 : 1, ms: cap(plan.combo.ms), yoyo: false },
    // Held still long enough to read, then a short fade in place.
    popup: plan.popup && {
      scale: plan.popup.scale,
      risePx: 0,
      stayMs: 450,
      ms: cap(plan.popup.ms),
    },
    banner: plan.banner && { ms: cap(plan.banner.ms) },
  }
}

function longest(plan: EffectPlan): number {
  return Math.max(
    0,
    plan.squash ? plan.hitPauseMs + plan.squash.inMs + plan.squash.outMs : 0,
    plan.wobble?.ms ?? 0,
    plan.pulse ? plan.pulse.ms * plan.pulse.times : 0,
    plan.combo ? plan.combo.ms * (plan.combo.yoyo ? 2 : 1) : 0,
    plan.popup ? plan.popup.stayMs + plan.popup.ms : 0,
    plan.banner?.ms ?? 0,
    plan.particles?.lifespanMs ?? 0,
    plan.shake?.ms ?? 0,
  )
}

/** The effects for an event at a combo tier. Same input, same plan (a fresh object each call). */
export function effectPlan(event: JuiceEvent, tier: ComboTier, reducedMotion: boolean): EffectPlan {
  const full = fullPlan(event, tier)
  const plan = reducedMotion ? calm(full) : full
  return { ...plan, totalMs: longest(plan) }
}
