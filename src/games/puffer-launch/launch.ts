// Puffer Launch's rules, kept out of the scene so they can be tested.

/** How far back the puffer can be pulled, and the least pull that counts as a launch. */
export const MAX_PULL = 100
export const MIN_PULL = 26
/** Keyboard aiming (and the tutorial) pull straight back and a little down, like a real sling. */
export const PULL_DIR = { x: -Math.cos(0.35), y: Math.sin(0.35) }

type Point = { x: number; y: number }

/** Where each of `count` castles stands, centred on `centreX`, `gap` apart. */
export function castleXs(count: number, centreX: number, gap: number): number[] {
  return Array.from({ length: count }, (_, i) => centreX + (i - (count - 1) / 2) * gap)
}

/** A pull (pointer minus the resting puffer) kept within MAX_PULL of the sling. */
export function clampPull(dx: number, dy: number): Point {
  const length = Math.hypot(dx, dy)
  if (length <= MAX_PULL) return { x: dx, y: dy }
  return { x: (dx / length) * MAX_PULL, y: (dy / length) * MAX_PULL }
}

/**
 * The castle a pull aims at, or null when the pull is too short or not backwards (so a little
 * tap or a forward drag never answers). A longer pull flies farther; the nearest castle to where
 * it would land is the one hit, so every launch picks exactly one answer.
 */
export function aimedCastle(dx: number, dy: number, xs: readonly number[]): number | null {
  const pull = Math.hypot(dx, dy)
  if (xs.length === 0 || dx >= 0 || pull < MIN_PULL) return null
  const t = Math.min(1, (pull - MIN_PULL) / (MAX_PULL - MIN_PULL))
  const landing = xs[0] + t * (xs[xs.length - 1] - xs[0])
  let best = 0
  for (let i = 1; i < xs.length; i++) {
    if (Math.abs(xs[i] - landing) < Math.abs(xs[best] - landing)) best = i
  }
  return best
}

/** The pull length that aims at castle `index` (for keyboard aiming), the inverse of aimedCastle. */
export function pullFor(index: number, count: number): number {
  const t = count > 1 ? index / (count - 1) : 0
  // 1 px past the least pull, so the nearest castle is aimed at from any direction.
  return MIN_PULL + 1 + t * (MAX_PULL - MIN_PULL - 1)
}

/** A point `t` (0-1) along the puffer's flight: straight across, arcing `peak` px above the line. */
export function arcPoint(from: Point, to: Point, peak: number, t: number): Point {
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t - 4 * peak * t * (1 - t),
  }
}

/** How long a flight of `distance` px takes: quick, so feedback stays close to the launch. */
export function flightMs(distance: number): number {
  return Math.round(320 + distance * 0.4)
}

/** How long until the puffer lands, from now: 0 once it has (or when nothing was launched). */
export function msUntil(landsAt: number, now: number): number {
  return Math.max(0, landsAt - now)
}

/** How high the flight arcs over a throw of `distance` px: higher for farther castles. */
export function arcPeak(distance: number): number {
  return Math.round(60 + 0.25 * distance)
}

/**
 * The puffer's velocity as it lands at the end of `arcPoint`'s flight lasting `ms`, in px per
 * physics step (1/60 s), so the physics world takes over at the same speed. Capped at `max`.
 */
export function landingVelocity(from: Point, to: Point, peak: number, ms: number, max = 12): Point {
  const step = 1000 / 60
  // The derivative of arcPoint at t = 1, per millisecond.
  const x = ((to.x - from.x) / ms) * step
  const y = ((to.y - from.y + 4 * peak) / ms) * step
  const speed = Math.hypot(x, y)
  return speed > max ? { x: (x / speed) * max, y: (y / speed) * max } : { x, y }
}

/** The scale that fits a `w` x `h` label inside `maxW` x `maxH` (never enlarged). */
export function fitScale(w: number, h: number, maxW: number, maxH: number): number {
  return Math.min(1, maxW / w, maxH / h)
}

/** The tutorial's demo loop: one pull to the nearest castle, a longer one, then a launch. */
export const DEMO_MS = 4800

export type DemoPose = {
  /** The hand's fingertip, relative to the resting puffer. */
  hand: { x: number; y: number; alpha: number; pressed: boolean }
  /** How far the puffer is pulled back (along PULL_DIR), or null when it rests or has flown. */
  pull: number | null
  /** The demo puffer's flight (t 0-1 along the arc) and how visible it is, or null. */
  flight: { t: number; alpha: number } | null
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => 0.5 - Math.cos(clamp01(v) * Math.PI) / 2

/** Where everything is `ms` into the demo loop, pulling `shortPull` then `longPull` px. */
export function demoPose(ms: number, shortPull: number, longPull: number): DemoPose {
  const t = ((ms % DEMO_MS) + DEMO_MS) % DEMO_MS
  const at = (pull: number) => ({ x: PULL_DIR.x * pull, y: PULL_DIR.y * pull })
  if (t < 500) {
    // The hand comes in from below and right, onto the puffer.
    const k = ease(t / 500)
    return {
      hand: { x: 70 * (1 - k), y: 70 * (1 - k), alpha: k, pressed: false },
      pull: null,
      flight: null,
    }
  }
  if (t < 3300) {
    let pull: number
    if (t < 700) pull = 0
    else if (t < 1500) pull = shortPull * ease((t - 700) / 800)
    else if (t < 2100) pull = shortPull
    else if (t < 2900) pull = shortPull + (longPull - shortPull) * ease((t - 2100) / 800)
    else pull = longPull
    return { hand: { ...at(pull), alpha: 1, pressed: t >= 600 }, pull, flight: null }
  }
  // Let go: the hand lifts away, and the puffer flies, then fades.
  const hand = { ...at(longPull), alpha: 1 - clamp01((t - 3300) / 300), pressed: false }
  if (t < 3950) return { hand, pull: null, flight: { t: (t - 3300) / 650, alpha: 1 } }
  if (t < 4350) return { hand, pull: null, flight: { t: 1, alpha: 1 - (t - 3950) / 400 } }
  return { hand, pull: null, flight: null }
}

// ---- Layouts: the answers in a row, stacked in a tower, or on rising steps ----

/**
 * Which way the answers stand: `row` castles side by side (aim by how far you pull), a `tower`
 * of stacked floors (aim by how low you pull), or `steps` that climb as they go (both).
 */
export type LayoutKind = 'row' | 'tower' | 'steps'
export const LAYOUTS: readonly LayoutKind[] = ['row', 'tower', 'steps']

/** One answer's place: its aim point, and which column and level of blocks it is. */
export type Slot = Point & { column: number; level: number }

/** The height of one floor (tower) or block (steps). */
export const FLOOR_H = 58
export const TOWER_X = 640
const ROW = { centre: 556, gap: 122 }
const STEPS = { centre: 566, gap: 114 }

/**
 * Where each of `count` answers stands. Row slots are castle feet on the ground; tower and
 * steps slots are block centres, with index 0 lowest. Steps climb to the right, so a flight to
 * a higher block always passes over the lower ones.
 */
export function layoutSlots(kind: LayoutKind, count: number, ground: number): Slot[] {
  const centre = (level: number) => ground - FLOOR_H * (level + 0.5)
  if (kind === 'row') {
    return castleXs(count, ROW.centre, ROW.gap).map((x, i) => ({
      x,
      y: ground,
      column: i,
      level: 0,
    }))
  }
  if (kind === 'tower') {
    return Array.from({ length: count }, (_, i) => ({
      x: TOWER_X,
      y: centre(i),
      column: 0,
      level: i,
    }))
  }
  return castleXs(count, STEPS.centre, STEPS.gap).map((x, i) => ({
    x,
    y: centre(i),
    column: i,
    level: i,
  }))
}

/**
 * The layout for the `n`th question of a game: they take turns, skipping the ones whose signs
 * are too small for this question's answers. The first question is always a row (the tutorial's).
 */
export function pickLayout(n: number, fits: Record<LayoutKind, boolean>): LayoutKind {
  const options = LAYOUTS.filter((kind) => kind === 'row' || fits[kind])
  return options[n % options.length]
}

/** Pull angles (radians below straight back) for the lowest and highest targets. */
export const ELEVATION = { low: -0.1, high: 0.95 }

/**
 * Where a pull aims, from 0 to 1 on each axis: `u` how far (pull length), `v` how high (how far
 * below straight back it's pulled, like a real sling). Null for a short or forward pull.
 */
export function aimPoint(dx: number, dy: number): { u: number; v: number } | null {
  const pull = Math.hypot(dx, dy)
  if (dx >= 0 || pull < MIN_PULL) return null
  const elevation = Math.atan2(dy, -dx)
  return {
    u: clamp01((pull - MIN_PULL) / (MAX_PULL - MIN_PULL)),
    v: clamp01((elevation - ELEVATION.low) / (ELEVATION.high - ELEVATION.low)),
  }
}

type Spread = { min: number; max: number } | null
function spread(values: number[]): Spread {
  const min = Math.min(...values)
  const max = Math.max(...values)
  return max - min < 1 ? null : { min, max }
}

/** Each target's place from 0 to 1 on the axes the layout spreads along (0 when it doesn't). */
function normalised(targets: readonly Point[]) {
  const xs = spread(targets.map((t) => t.x))
  const ys = spread(targets.map((t) => t.y))
  return {
    xs,
    ys,
    at: targets.map((t) => ({
      u: xs ? (t.x - xs.min) / (xs.max - xs.min) : 0,
      // Higher on screen is a smaller y.
      v: ys ? (ys.max - t.y) / (ys.max - ys.min) : 0,
    })),
  }
}

/**
 * The target a pull aims at, or null for a short or forward pull. Length aims across, angle
 * aims up; the nearest target on the axes the layout uses is hit, so every launch picks exactly
 * one answer. For a row this is `aimedCastle`.
 */
export function aimedTarget(dx: number, dy: number, targets: readonly Point[]): number | null {
  const aim = aimPoint(dx, dy)
  if (!aim || targets.length === 0) return null
  const { xs, ys, at } = normalised(targets)
  let best = 0
  let bestDistance = Infinity
  at.forEach((p, i) => {
    const du = xs ? p.u - aim.u : 0
    const dv = ys ? p.v - aim.v : 0
    const distance = du * du + dv * dv
    if (distance < bestDistance) {
      bestDistance = distance
      best = i
    }
  })
  return best
}

/** A pull that aims at target `index` (keyboard aiming): the inverse of aimedTarget. */
export function pullToward(index: number, targets: readonly Point[]): Point {
  const { xs, ys, at } = normalised(targets)
  const { u, v } = at[index]
  // 1 px past the least pull, so the nearest target is aimed at from any direction.
  const length = xs ? MIN_PULL + 1 + u * (MAX_PULL - MIN_PULL - 1) : (MIN_PULL + MAX_PULL) / 2
  const elevation = ys
    ? ELEVATION.low + v * (ELEVATION.high - ELEVATION.low)
    : Math.atan2(PULL_DIR.y, -PULL_DIR.x)
  return { x: -Math.cos(elevation) * length, y: Math.sin(elevation) * length }
}

/** The arc's height for a flight, kept low enough that its top stays below `ceiling`. */
export function flightPeak(from: Point, to: Point, ceiling = 200): number {
  const room = (from.y + to.y) / 2 - ceiling
  return Math.max(20, Math.min(arcPeak(Math.abs(to.x - from.x)), room))
}
