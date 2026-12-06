// Reef Defense rules, kept apart from Phaser so they can be tested.

/** Where the reef wall's front edge is: an urchin stops here when time runs out. */
export const REEF_EDGE = 170
/** Where each urchin comes in. */
export const START_X = 730
/** Without a timer an urchin takes this long to drift most of the way, then waits. */
export const UNTIMED_MS = 14_000
/** ...stopping this far short of the reef, so nobody is ever rushed. */
export const UNTIMED_STOP = 0.8

/** The towers' centres along the sand, evenly spread to the right of the reef. */
export function towerSlots(count: number, left = 255, right = 722): number[] {
  if (count <= 1) return [Math.round((left + right) / 2)]
  const step = (right - left) / (count - 1)
  return Array.from({ length: count }, (_, i) => Math.round(left + i * step))
}

/**
 * How an urchin drifts once a question's clock starts: to the reef edge just as the timer runs
 * out, or (no timer) most of the way and then it waits.
 */
export function urchinDrift(timeLimitSeconds: number | null): { toX: number; durationMs: number } {
  if (timeLimitSeconds === null) {
    return {
      toX: Math.round(START_X - (START_X - REEF_EDGE) * UNTIMED_STOP),
      durationMs: UNTIMED_MS,
    }
  }
  return { toX: REEF_EDGE, durationMs: timeLimitSeconds * 1000 }
}

/** The colour of the urchin in wave `n` (0-based), so each wave looks new. */
export function urchinColor(n: number): number {
  const colors = [0x7a4fd1, 0xd14f8a, 0x2f8fa8, 0xd18a2f]
  return colors[((n % colors.length) + colors.length) % colors.length]
}
