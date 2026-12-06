/** Points for a correct answer; a speed bonus scales it down to half over the time window. */
const BASE_POINTS = 1000
/** Time window for the speed bonus when the game has no timer. */
const DEFAULT_WINDOW_SECONDS = 20
/** Reef Runner's streak bonus: this much per answer already in the streak... */
const STREAK_STEP_POINTS = 500
/** ...counting at most this many answers (so up to +2000). */
const MAX_STREAK_STEPS = 4
/** Every this-many-th answer in a play is a Big question, worth double (before the streak bonus). */
export const BIG_QUESTION_EVERY = 5
/** Right answers in a row (timed games) that give the next question more time... */
export const SLOWMO_STREAK = 3
/** ...this many times the time limit. */
export const SLOWMO_FACTOR = 1.5
/** Right answers in a row that earn Reef Runner's shield (with lives on). */
export const SHIELD_STREAK = 5

/** Whether the play's `answerNumber`-th answer (1-based, timeouts included) is a Big question. */
export function isBigQuestion(answerNumber: number): boolean {
  return answerNumber > 0 && answerNumber % BIG_QUESTION_EVERY === 0
}

/**
 * Mirrors the formula in submit_answer() (supabase/migrations/20261026000000_* and, for
 * the streak bonus, 20261029000001_*). `streak` is the number of right answers in a row
 * before this one; pass it only for templates with a streak bonus (Reef Runner).
 */
export function answerPoints(input: {
  correct: boolean
  speedBonus: boolean
  elapsedMs?: number
  timeLimitSeconds: number | null
  streak?: number
  /** A Big question (see `isBigQuestion`): base and speed points count double. */
  big?: boolean
}): number {
  if (!input.correct) return 0
  const bonus = STREAK_STEP_POINTS * Math.min(input.streak ?? 0, MAX_STREAK_STEPS)
  const times = input.big ? 2 : 1
  if (!input.speedBonus) return BASE_POINTS * times + bonus
  const windowMs = (input.timeLimitSeconds ?? DEFAULT_WINDOW_SECONDS) * 1000
  const elapsed = Math.min(Math.max(input.elapsedMs ?? windowMs, 0), windowMs)
  // Integer maths until the final division, so .5 cases round exactly like the database.
  return (
    Math.round((BASE_POINTS * windowMs - (BASE_POINTS / 2) * elapsed) / windowMs) * times + bonus
  )
}
