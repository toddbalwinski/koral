// Reef Defense rules, kept apart from Phaser so they can be tested.
// A tower defense in the style kids know: fish swim a sandy trail to the reef in waves; right
// answers pay pearls; pearls buy towers (four kinds) on pads beside the trail, upgrades, or come
// back half when a tower is sold. Waves start on a countdown or early with "Send now". The reef's
// health is only the game's own outcome: points, stars and coins come from answers (game-design §1).

export type Point = { x: number; y: number }

/** The map is a grid of 48 px cells under the prompt and above the answer row. */
export const CELL = 48
export const GRID = { x: 16, y: 126, cols: 16, rows: 7 }

/** Cell centre in canvas pixels. Columns may run off the grid (the trail enters and leaves). */
export function cellCenter(col: number, row: number): Point {
  return { x: GRID.x + col * CELL + CELL / 2, y: GRID.y + row * CELL + CELL / 2 }
}

/** The trail's corners in cells, from off the right edge to the reef off the left. */
export const TRAIL_CELLS: readonly [number, number][] = [
  [16, 1],
  [11, 1],
  [11, 4],
  [7, 4],
  [7, 1],
  [3, 1],
  [3, 5],
  [-1, 5],
]
export const PATH: readonly Point[] = TRAIL_CELLS.map(([c, r]) => cellCenter(c, r))

/** Every cell the trail covers (for laying sand tiles and keeping pads off it). */
export function trailCells(): [number, number][] {
  const cells: [number, number][] = []
  for (let i = 1; i < TRAIL_CELLS.length; i++) {
    const [c0, r0] = TRAIL_CELLS[i - 1]
    const [c1, r1] = TRAIL_CELLS[i]
    const steps = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0))
    for (let s = i === 1 ? 0 : 1; s <= steps; s++) {
      cells.push([c0 + Math.sign(c1 - c0) * s, r0 + Math.sign(r1 - r0) * s])
    }
  }
  return cells
}

/** Build pads beside the trail, in cells (auto-build fills them nearest the reef first). */
export const PADS: readonly Point[] = (
  [
    [1, 3],
    [5, 3],
    [4, 6],
    [9, 2],
    [9, 6],
    [13, 3],
    [15, 3],
  ] as const
).map(([c, r]) => cellCenter(c, r))

// Path geometry ---------------------------------------------------------------------------

const SEGMENTS = PATH.slice(1).map((b, i) => {
  const a = PATH[i]
  return { a, b, length: Math.hypot(b.x - a.x, b.y - a.y) }
})
export const PATH_LENGTH = SEGMENTS.reduce((sum, s) => sum + s.length, 0)

/** Where a fish is after swimming `distance` px along the trail, and which way it faces (radians). */
export function pointAt(distance: number): Point & { angle: number } {
  let left = Math.max(0, distance)
  for (const { a, b, length } of SEGMENTS) {
    if (left <= length) {
      const t = length === 0 ? 0 : left / length
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      }
    }
    left -= length
  }
  const end = PATH[PATH.length - 1]
  return { ...end, angle: Math.PI }
}

// Towers ----------------------------------------------------------------------------------

export type TowerKind = 'dart' | 'cannon' | 'net' | 'rocket'
export const TOWER_KINDS: readonly TowerKind[] = ['dart', 'cannon', 'net', 'rocket']
export const MAX_LEVEL = 3

export type TowerStats = {
  name: string
  /** Pearls to build; each upgrade costs the same again. */
  cost: number
  range: number
  cooldownMs: number
  damage: number
  /** Hits everything within this radius of the target (cannon). */
  splash: number
  /** Slows what it hits to this fraction of its speed for `slowMs` (net). */
  slow: number
  slowMs: number
  /** Damage that ignores armour (rockets). */
  pierce: boolean
}

const BASE: Record<TowerKind, TowerStats> = {
  dart: {
    name: 'Dart',
    cost: 2,
    range: 110,
    cooldownMs: 420,
    damage: 1,
    splash: 0,
    slow: 1,
    slowMs: 0,
    pierce: false,
  },
  cannon: {
    name: 'Cannon',
    cost: 3,
    range: 120,
    cooldownMs: 1200,
    damage: 2,
    splash: 52,
    slow: 1,
    slowMs: 0,
    pierce: false,
  },
  net: {
    name: 'Bubble net',
    cost: 3,
    range: 100,
    cooldownMs: 900,
    damage: 0,
    splash: 40,
    slow: 0.5,
    slowMs: 1500,
    pierce: false,
  },
  rocket: {
    name: 'Rocket',
    cost: 4,
    range: 190,
    cooldownMs: 1500,
    damage: 4,
    splash: 0,
    slow: 1,
    slowMs: 0,
    pierce: true,
  },
}

/** A tower's stats at level 1-3: each level reaches 15% further and fires 20% faster; level 3 hits harder. */
export function towerStats(kind: TowerKind, level: number): TowerStats {
  const base = BASE[kind]
  const l = Math.min(Math.max(level, 1), MAX_LEVEL)
  return {
    ...base,
    range: Math.round(base.range * (1 + 0.15 * (l - 1))),
    cooldownMs: Math.round(base.cooldownMs * 0.8 ** (l - 1)),
    damage: base.damage === 0 ? 0 : base.damage + (l === MAX_LEVEL ? 1 : 0),
    slow: l === MAX_LEVEL && kind === 'net' ? 0.35 : base.slow,
  }
}

/** Pearls to go from `level` to the next (null at the top). */
export function upgradeCost(kind: TowerKind, level: number): number | null {
  return level >= MAX_LEVEL ? null : BASE[kind].cost
}

/** What selling gives back: half of everything spent on the tower, rounded down. */
export function sellValue(kind: TowerKind, level: number): number {
  return Math.floor((BASE[kind].cost * level) / 2)
}

// Fish ------------------------------------------------------------------------------------

export type FishKind = 'green' | 'pink' | 'eel' | 'red' | 'orange' | 'puffer'

export type FishStats = {
  hp: number
  speed: number
  /** Reef health lost if it gets through. */
  damage: number
  /** Non-piercing hits do this much less (never below 1 for a hit that does damage). */
  armour: number
  /** Spawns these when popped (red fish split into two small orange ones). */
  splitsInto: FishKind[]
  scale: number
}

export const FISH: Record<FishKind, FishStats> = {
  green: { hp: 3, speed: 46, damage: 6, armour: 0, splitsInto: [], scale: 0.7 },
  pink: { hp: 2, speed: 84, damage: 5, armour: 0, splitsInto: [], scale: 0.55 },
  eel: { hp: 8, speed: 38, damage: 10, armour: 1, splitsInto: [], scale: 0.9 },
  red: { hp: 4, speed: 44, damage: 8, armour: 0, splitsInto: ['orange', 'orange'], scale: 0.8 },
  orange: { hp: 2, speed: 60, damage: 4, armour: 0, splitsInto: [], scale: 0.55 },
  puffer: { hp: 40, speed: 28, damage: 30, armour: 1, splitsInto: [], scale: 1.4 },
}

/** Damage a hit does to a fish: armour blunts non-piercing hits but a hit always does at least 1. */
export function hitDamage(damage: number, armour: number, pierce: boolean): number {
  if (damage <= 0) return 0
  return pierce ? damage : Math.max(1, damage - armour)
}

export type Wave = { fish: FishKind[]; spacingMs: number }

/**
 * Wave `n` (1-based): it starts with a few green fish, adds fast pink ones from wave 2, red
 * splitters from 3 and armoured eels from 4; every fifth wave brings a pufferfish boss. Waves grow
 * and tighten up to a cap.
 */
export function waveFor(n: number): Wave {
  const fish: FishKind[] = []
  const green = Math.min(2 + n, 8)
  for (let i = 0; i < green; i++) fish.push('green')
  if (n >= 2) for (let i = 0; i < Math.min(n - 1, 5); i++) fish.push('pink')
  if (n >= 3) for (let i = 0; i < Math.min(Math.floor((n - 1) / 2), 4); i++) fish.push('red')
  if (n >= 4) for (let i = 0; i < Math.min(n - 3, 3); i++) fish.push('eel')
  if (n % 5 === 0) fish.push('puffer')
  // Mix them so a wave isn't all greens then all eels.
  const mixed = fish.map((f, i) => ({ f, k: (i * 7919) % fish.length })).sort((a, b) => a.k - b.k)
  return { fish: mixed.map((m) => m.f), spacingMs: Math.max(450, 1100 - n * 60) }
}

/** Seconds between waves before the next sets off by itself ("Send now" skips the wait). */
export const WAVE_GAP_S = 8

// Targeting and economy -------------------------------------------------------------------

export type Target = { id: number; distance: number; x: number; y: number }

/** The fish a tower fires at: the one in range that is furthest along the trail, or null. */
export function pickTarget<T extends Target>(from: Point, range: number, fish: readonly T[]) {
  let best: T | null = null
  for (const f of fish) {
    if (Math.hypot(f.x - from.x, f.y - from.y) > range) continue
    if (!best || f.distance > best.distance) best = f
  }
  return best
}

/** Everything within `radius` of `at` (splash). */
export function within<T extends Point>(at: Point, radius: number, fish: readonly T[]): T[] {
  return fish.filter((f) => Math.hypot(f.x - at.x, f.y - at.y) <= radius)
}

/** Pearls for a right answer (a Big question pays double). */
export function answerPearls(big: boolean): number {
  return big ? 6 : 3
}
export const START_PEARLS = 4

export type PadState = { kind: TowerKind | null; level: number }

/**
 * Keyboard players never tap a pad, so their pearls spend themselves: a dart on the first empty pad
 * nearest the reef, else an upgrade of the lowest tower. Returns the pad and what to do, or null when
 * there's nothing affordable.
 */
export function autoSpend(
  pads: readonly PadState[],
  pearls: number,
): { pad: number; build: TowerKind | null } | null {
  const empty = pads.findIndex((p) => p.kind === null)
  if (empty !== -1) return pearls >= BASE.dart.cost ? { pad: empty, build: 'dart' } : null
  let best = -1
  for (const [i, p] of pads.entries()) {
    const cost = p.kind && upgradeCost(p.kind, p.level)
    if (cost === null || cost === undefined || cost > pearls) continue
    if (best === -1 || p.level < pads[best].level) best = i
  }
  return best === -1 ? null : { pad: best, build: null }
}

export const REEF_HEALTH = 100

/** The reef's health after a fish gets through (never below 0). */
export function hurtReef(health: number, damage: number): number {
  return Math.max(0, health - damage)
}

/** The end-of-game line. */
export function reefOutcome(health: number, waves: number): string {
  const held = `${waves} ${waves === 1 ? 'wave' : 'waves'}`
  if (health >= REEF_HEALTH) return `Reef saved from ${held}! Not a scratch.`
  if (health >= 60) return `Reef saved from ${held}! ${health}% healthy.`
  if (health > 0) return `The reef held on through ${held}: ${health}% healthy.`
  return `The fish got through this time (${held}).`
}
