// Each arcade game's twist (game-design §3.2), kept out of the scenes so it can be tested. All of it is
// visual: points, timeouts and stars stay with the server.

/** Which third of the round question `index` (0-based) is in: 0, 1 or 2. */
export function stageOf(index: number, total: number): 0 | 1 | 2 {
  if (total <= 0) return 0
  return Math.min(2, Math.floor((index * 3) / total)) as 0 | 1 | 2
}

/** Fish Catch: one length of the tank takes less time the longer the streak (up to 40% faster). */
export function fishSwimMs(baseMs: number, streak: number): number {
  return Math.round(baseMs / (1 + 0.1 * Math.min(Math.max(streak, 0), 4)))
}

/** Target Shoot: how far (px) targets sway sideways in each stage; still in the first. */
export const TARGET_SWAY = [0, 24, 48] as const

/** Bubble Pop: how much faster the bubbles drift in each stage. */
export const BUBBLE_SPEED = [1, 1.25, 1.5] as const
