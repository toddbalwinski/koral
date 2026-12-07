// Target Shoot's gallery layer: between answers, ducks glide along the water row to shoot for the
// game's own duck count. Points, stars and coins still come from answers alone (game-design §3.2).

export type DuckKind = 'yellow' | 'brown' | 'white' | 'target'

/** A duck sets off every SPAWN_MS while a question is open, gliding at DUCK_SPEED px/s. */
export const SPAWN_MS = 1500
export const DUCK_SPEED = 95

/** The duck kinds in order, the same every game: every fifth is a bullseye duck worth 2. */
export function duckAt(n: number): DuckKind {
  if (n % 5 === 4) return 'target'
  return (['yellow', 'brown', 'white'] as const)[n % 3]
}

/** Ducks a hit counts for. */
export function duckValue(kind: DuckKind): number {
  return kind === 'target' ? 2 : 1
}

/** Later stages send the ducks faster (1x, 1.2x, 1.4x), like the targets' sway. */
export function duckSpeed(stage: number): number {
  return DUCK_SPEED * (1 + 0.2 * stage)
}

/** The finish line's duck count. */
export function duckLine(ducks: number): string {
  return ducks === 1 ? '1 duck' : `${ducks} ducks`
}
