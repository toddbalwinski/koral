/** Points for a correct answer; a speed bonus scales it down to half over the time window. */
const BASE_POINTS = 1000
/** Time window for the speed bonus when the game has no timer. */
const DEFAULT_WINDOW_SECONDS = 20

/** Mirrors the formula in submit_answer() (supabase/migrations/20261026000000_*). */
export function answerPoints(input: {
  correct: boolean
  speedBonus: boolean
  elapsedMs?: number
  timeLimitSeconds: number | null
}): number {
  if (!input.correct) return 0
  if (!input.speedBonus) return BASE_POINTS
  const windowMs = (input.timeLimitSeconds ?? DEFAULT_WINDOW_SECONDS) * 1000
  const elapsed = Math.min(Math.max(input.elapsedMs ?? windowMs, 0), windowMs)
  // Integer maths until the final division, so .5 cases round exactly like the database.
  return Math.round((BASE_POINTS * windowMs - (BASE_POINTS / 2) * elapsed) / windowMs)
}
