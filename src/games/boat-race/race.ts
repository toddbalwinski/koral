// Boat Race rules, kept apart from Phaser so they can be tested.
// A top-down racer in the style kids know: four ships sail laps of a loop round an island. Right
// answers fill the sails (a speed boost); between answers the player picks the inner or outer line to
// catch wind gusts and miss rocks. The placing is the game's own ending: points, stars and coins come
// from answers alone (game-design §3.2).

export type Point = { x: number; y: number }

/** The loop: two straights joined by half circles round CENTERS, RADIUS out from them. */
export const CENTERS: readonly [Point, Point] = [
  { x: 180, y: 276 },
  { x: 620, y: 276 },
]
export const RADIUS = 100
/** The two racing lines, as offsets outward from the centre line. */
export const LINES = [-24, 24] as const
export type Line = 0 | 1

const STRAIGHT = CENTERS[1].x - CENTERS[0].x
const ARC = Math.PI * RADIUS
/** One lap along the centre line; the start line is the middle of the bottom straight. */
export const LAP = 2 * STRAIGHT + 2 * ARC

/** Where a ship is `s` px into the race on a line `offset` px outward, and its heading (radians). */
export function pointAt(s: number, offset = 0): Point & { heading: number } {
  let d = ((s % LAP) + LAP) % LAP
  const [left, right] = CENTERS
  const bottom = left.y + RADIUS
  const top = left.y - RADIUS
  const half = STRAIGHT / 2
  if (d < half) return { x: left.x + half + d, y: bottom + offset, heading: 0 }
  d -= half
  if (d < ARC) return arcPoint(right, Math.PI / 2 - d / RADIUS, offset)
  d -= ARC
  if (d < STRAIGHT) return { x: right.x - d, y: top - offset, heading: Math.PI }
  d -= STRAIGHT
  if (d < ARC) return arcPoint(left, -Math.PI / 2 - d / RADIUS, offset)
  d -= ARC
  return { x: left.x + d, y: bottom + offset, heading: 0 }
}

function arcPoint(c: Point, angle: number, offset: number) {
  const r = RADIUS + offset
  return {
    x: c.x + Math.cos(angle) * r,
    y: c.y + Math.sin(angle) * r,
    heading: Math.atan2(-Math.cos(angle), Math.sin(angle)),
  }
}

/** Laps finished after `s` px. */
export function lapsDone(s: number): number {
  return Math.floor(Math.max(0, s) / LAP)
}

// Speed ----------------------------------------------------------------------------------------

/** Cruising speed in px/s: about 21 s a lap. */
export const CRUISE = 72

export type Boost = { factor: number; ms: number }
/** Filled sails after a right answer (longer for a Big question). */
export function answerBoost(big: boolean): Boost {
  return { factor: 2, ms: big ? 5000 : 3000 }
}
export const GUST: Boost = { factor: 1.5, ms: 1000 }
export const ROCK: Boost = { factor: 0.6, ms: 900 }

/**
 * Along each lap, at these distances, one line has a gust and the other a rock, alternating, so the
 * player has a choice to make every few seconds.
 */
export const MARKS: readonly { s: number; gust: Line }[] = [
  { s: 170, gust: 1 },
  { s: 520, gust: 0 },
  { s: 860, gust: 1 },
  { s: 1230, gust: 0 },
]
/** How close (px along the course) a ship must pass to take a gust or hit a rock. */
export const MARK_REACH = 18

/** The marks a ship passes going from `from` to `to` px, with what it meets on its line. */
export function marksPassed(from: number, to: number, line: Line) {
  const met: { lap: number; mark: number; kind: 'gust' | 'rock' }[] = []
  for (let lap = lapsDone(from); lap <= lapsDone(to); lap++) {
    MARKS.forEach((m, mark) => {
      const at = lap * LAP + m.s
      if (at > from && at <= to) met.push({ lap, mark, kind: m.gust === line ? 'gust' : 'rock' })
    })
  }
  return met
}

/** The rivals' base paces (share of cruise): the slowest to the fastest. */
export const RIVAL_PACE = [0.98, 1.07, 1.15]
export const RIVALS = RIVAL_PACE.length

/** The line a rival steers for at a mark: usually the gust, but each rival misses some, so they spread out. */
export function rivalLine(rival: number, mark: number): Line {
  const gust = MARKS[mark].gust
  return (mark + rival) % 3 === 0 ? ((1 - gust) as Line) : gust
}

/** Ships closer than this along the course on one line would overlap (a ship is about 57 px long). */
export const SHIP_GAP = 64

/**
 * The line a rival actually takes: the one it wants, unless another ship is already there within
 * SHIP_GAP and the other line is clear, so ships don't sail through each other.
 */
export function clearLine(
  want: Line,
  s: number,
  others: readonly { s: number; line: Line }[],
): Line {
  const blocked = (l: Line) => others.some((o) => o.line === l && Math.abs(o.s - s) < SHIP_GAP)
  const other = (1 - want) as Line
  return blocked(want) && !blocked(other) ? other : want
}

/**
 * Where a rival that moved from `before` to `after` on `line` may be: never through a ship ahead of it
 * on that line (it holds SHIP_GAP behind), and never backwards.
 */
export function holdBack(
  before: number,
  after: number,
  line: Line,
  others: readonly { s: number; line: Line }[],
): number {
  let s = after
  for (const o of others) {
    if (o.line === line && o.s >= before) s = Math.min(s, o.s - SHIP_GAP)
  }
  return Math.max(before, s)
}

/**
 * A rival's speed: its pace, eased back a little (up to 5%) when it is well ahead of the player and
 * pushed (up to 30%) when well behind, so the race stays close without handing a slow game a win.
 */
export function rivalSpeed(rival: number, rivalS: number, playerS: number): number {
  const gap = rivalS - playerS
  const band = Math.max(-0.05, Math.min(0.3, -gap / 2000))
  return CRUISE * (RIVAL_PACE[rival] + band)
}

/** The player's place (0 is first) given everyone's distance; the player wins ties. */
export function playerPlace(player: number, rivals: readonly number[]): number {
  return rivals.filter((s) => s > player).length
}

export const PLACE = ['1st', '2nd', '3rd', '4th'] as const
export const FINISH_TITLE = [
  'You won!',
  'Second place!',
  'Third place!',
  'Fourth place. Try again!',
]
