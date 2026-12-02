// Angler Light's rules, kept out of the scene so they can be tested.

/** Places a fish can hide: two rows of three, between the prompt and the score line. */
export const SLOTS: readonly { x: number; y: number }[] = [
  { x: 150, y: 255 },
  { x: 400, y: 235 },
  { x: 650, y: 255 },
  { x: 150, y: 455 },
  { x: 400, y: 475 },
  { x: 650, y: 455 },
]

/** Which slots this question's `count` fish use: a different spread for each question (seeded). */
export function slotsFor(count: number, seed: number): { x: number; y: number }[] {
  const order = SLOTS.map((_, i) => i)
  let s = (seed * 2654435761 + 1) >>> 0
  for (let i = order.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0
    const j = s % (i + 1)
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order.slice(0, count).map((i) => SLOTS[i])
}

/** Moves `from` toward `to` by at most `maxStep`, landing exactly on it when close. */
export function approach(from: number, to: number, maxStep: number): number {
  const d = to - from
  return Math.abs(d) <= maxStep ? to : from + Math.sign(d) * maxStep
}

/** Keeps a point inside the area the angler can swim in. */
export function clampToWater(
  x: number,
  y: number,
  area: { left: number; right: number; top: number; bottom: number },
): { x: number; y: number } {
  return {
    x: Math.min(area.right, Math.max(area.left, x)),
    y: Math.min(area.bottom, Math.max(area.top, y)),
  }
}
