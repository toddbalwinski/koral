// Reef Defense rules, kept apart from Phaser so they can be tested.
// A real tower defense: urchins walk a winding path to the reef; right answers earn pearls that build
// or upgrade coral towers on rock spots; towers fire on their own. The reef's health is only the
// game's own outcome: points, stars and coins still come from answers alone (game-design §1).

export type Point = { x: number; y: number }

/** The path urchins walk, from off the right edge to the reef on the left. */
export const PATH: readonly Point[] = [
  { x: 840, y: 200 },
  { x: 620, y: 200 },
  { x: 620, y: 320 },
  { x: 420, y: 320 },
  { x: 420, y: 220 },
  { x: 250, y: 220 },
  { x: 250, y: 400 },
  { x: 110, y: 400 },
]

/** Rock spots for towers, nearest the reef first (the order auto-build fills them in). */
export const SPOTS: readonly Point[] = [
  { x: 170, y: 320 },
  { x: 330, y: 290 },
  { x: 520, y: 260 },
  { x: 520, y: 390 },
  { x: 710, y: 270 },
]

export const MAX_LEVEL = 3
export const REEF_HEALTH = 100
/** Health a pearl restores once every tower is at the top level. */
export const PEARL_HEAL = 10

export type TowerStats = { range: number; cooldownMs: number; damage: number }
const TOWERS: readonly TowerStats[] = [
  { range: 125, cooldownMs: 900, damage: 1 },
  { range: 145, cooldownMs: 650, damage: 1 },
  { range: 165, cooldownMs: 500, damage: 2 },
]

/** A tower's stats at level 1-3. */
export function towerStats(level: number): TowerStats {
  return TOWERS[Math.min(Math.max(level, 1), MAX_LEVEL) - 1]
}

function segments(path: readonly Point[]) {
  return path.slice(1).map((b, i) => {
    const a = path[i]
    return { a, b, length: Math.hypot(b.x - a.x, b.y - a.y) }
  })
}
const SEGMENTS = segments(PATH)

/** The path's length in pixels. */
export const PATH_LENGTH = SEGMENTS.reduce((sum, s) => sum + s.length, 0)

/** Where an urchin is after walking `distance` pixels along the path (clamped to its ends). */
export function pointAt(distance: number): Point {
  let left = Math.max(0, distance)
  for (const { a, b, length } of SEGMENTS) {
    if (left <= length) {
      const t = length === 0 ? 0 : left / length
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
    }
    left -= length
  }
  return { ...PATH[PATH.length - 1] }
}

export type UrchinSpec = { hp: number; speed: number; damage: number; boss: boolean }
export type Wave = { urchins: UrchinSpec[]; spacingMs: number }

/**
 * The wave sent after answer `n` (0-based): more, tougher and faster urchins as the game goes on,
 * and a boss starfish after a Big question.
 */
export function waveFor(n: number, big: boolean): Wave {
  const count = Math.min(2 + Math.floor(n / 2), 6)
  const hp = 2 + Math.floor(n / 3)
  const speed = Math.min(40 + n * 3, 70)
  const urchins: UrchinSpec[] = Array.from({ length: count }, () => ({
    hp,
    speed,
    damage: 8,
    boss: false,
  }))
  if (big) urchins.push({ hp: 10 + n, speed: 30, damage: 25, boss: true })
  return { urchins, spacingMs: 1400 }
}

export type Target = { id: number; distance: number; x: number; y: number }

/** The urchin a tower fires at: the one in range that is furthest along the path, or null. */
export function pickTarget<T extends Target>(from: Point, range: number, urchins: readonly T[]) {
  let best: T | null = null
  for (const u of urchins) {
    if (Math.hypot(u.x - from.x, u.y - from.y) > range) continue
    if (!best || u.distance > best.distance) best = u
  }
  return best
}

/**
 * Where an unspent pearl goes: the first empty spot nearest the reef, else the lowest tower that
 * can still grow, else -1 (every tower is at the top level: the pearl heals the reef instead).
 */
export function autoSpot(levels: readonly number[]): number {
  const empty = levels.findIndex((l) => l === 0)
  if (empty !== -1) return empty
  let best = -1
  for (const [i, l] of levels.entries()) {
    if (l < MAX_LEVEL && (best === -1 || l < levels[best])) best = i
  }
  return best
}

/** The reef's health after an urchin gets through (never below 0). */
export function hurtReef(health: number, damage: number): number {
  return Math.max(0, health - damage)
}

/** The end-of-game line for the reef. */
export function reefOutcome(health: number): string {
  if (health >= REEF_HEALTH) return 'Reef saved! Not a scratch.'
  if (health >= 60) return `Reef saved! ${health}% healthy.`
  if (health > 0) return `The reef held on: ${health}% healthy.`
  return 'The urchins got through this time.'
}

/** The colour of the urchins in wave `n` (0-based), so each wave looks new. */
export function urchinColor(n: number): number {
  const colors = [0x7a4fd1, 0xd14f8a, 0x2f8fa8, 0xd18a2f]
  return colors[((n % colors.length) + colors.length) % colors.length]
}
