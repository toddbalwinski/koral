// Reef Runner's runner layer: between gates, pearls to collect and eels or pufferfish to dodge come
// down the lanes. They only change the run's own pearl count, never points (game-design §3.2).

export type PickupKind = 'pearl' | 'eel' | 'puffer'

/** Pickups fall this fast (px/s, before the reef's slow-downs); one arrives every SPAWN_MS. */
export const PICKUP_SPEED = 150
export const SPAWN_MS = 650
/** No new pickups once the gate's bottom edge is this close to the turtle (px), so its arrival is clear. */
export const GATE_CLEAR_PX = 90
/** A pickup touches the turtle when it is this close to the turtle's row (px). */
export const HIT_RANGE = 26

/**
 * The next pickup: a random lane, a hazard about one time in three (never twice in a row in the same
 * lane, so a player who just dodged isn't boxed in), a pearl otherwise.
 */
export function nextPickup(
  rand: () => number,
  laneCount: number,
  last: { lane: number; kind: PickupKind } | null,
): { lane: number; kind: PickupKind } {
  const lane = Math.min(laneCount - 1, Math.floor(rand() * laneCount))
  const hazard = rand() < 0.35 && !(last && last.kind !== 'pearl' && last.lane === lane)
  return { lane, kind: hazard ? (rand() < 0.5 ? 'eel' : 'puffer') : 'pearl' }
}

/** The run's pearls after touching a pickup: a pearl adds one, a hazard knocks one loose. */
export function touch(pearls: number, kind: PickupKind): number {
  return kind === 'pearl' ? pearls + 1 : Math.max(0, pearls - 1)
}

/** The finish line's pearl count. */
export function pearlLine(pearls: number): string {
  return pearls === 1 ? '1 pearl collected' : `${pearls} pearls collected`
}
