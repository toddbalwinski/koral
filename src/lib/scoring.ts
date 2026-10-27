/** Points for a correct answer; a speed bonus scales it down to half over the time window. */
const BASE_POINTS = 1000
/** Time window for the speed bonus when the game has no timer. */
<<<<<<< HEAD
export const DEFAULT_WINDOW_SECONDS = 20
/** Reef Runner's streak bonus: this much per answer already in the streak... */
export const STREAK_STEP_POINTS = 500
/** ...counting at most this many answers (so up to +2000). */
export const MAX_STREAK_STEPS = 4
=======
const DEFAULT_WINDOW_SECONDS = 20
>>>>>>> origin/main

/**
 * Mirrors the formula in submit_answer() (supabase/migrations/20261026000000_* and, for
 * the streak bonus, 20261028000000_*). `streak` is the number of right answers in a row
 * before this one; pass it only for templates with a streak bonus (Reef Runner).
 */
export function answerPoints(input: {
  correct: boolean
  speedBonus: boolean
  elapsedMs?: number
  timeLimitSeconds: number | null
  streak?: number
}): number {
  if (!input.correct) return 0
  const bonus = STREAK_STEP_POINTS * Math.min(input.streak ?? 0, MAX_STREAK_STEPS)
  if (!input.speedBonus) return BASE_POINTS + bonus
  const windowMs = (input.timeLimitSeconds ?? DEFAULT_WINDOW_SECONDS) * 1000
  const elapsed = Math.min(Math.max(input.elapsedMs ?? windowMs, 0), windowMs)
<<<<<<< HEAD
  return Math.round(BASE_POINTS * (1 - elapsed / windowMs / 2)) + bonus
=======
  // Integer maths until the final division, so .5 cases round exactly like the database.
  return Math.round((BASE_POINTS * windowMs - (BASE_POINTS / 2) * elapsed) / windowMs)
>>>>>>> origin/main
}
