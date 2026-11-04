// Stars per play (context/game-design.md §5). finish_play() computes the same numbers on the
// server and stores them; this copy is for previews and the end screen. Change both together.

/** Endless games: right answers for 3 stars, in rounds of the question set, when the teacher hasn't set one. */
export const DEFAULT_ENDLESS_STAR_ROUNDS = 2

/**
 * Normal games: 1 star from 50% right, 2 from 80%, 3 at 100%. Unanswered questions count as
 * wrong, so `total` is the question count. Integer maths, so exact thresholds count everywhere.
 */
export function starsFor(correct: number, total: number): number {
  if (total <= 0) return 0
  if (correct >= total) return 3
  if (correct * 100 >= 80 * total) return 2
  if (correct * 100 >= 50 * total) return 1
  return 0
}

/**
 * Endless games can never reach 100%, so stars come from right answers: 3 stars at
 * `rounds * questions`, 2 at half of that, 1 at a quarter (both rounded up).
 */
export function endlessStarsFor(correct: number, questions: number, rounds: number): number {
  const target = rounds * questions
  if (target <= 0) return 0
  if (correct >= target) return 3
  if (correct >= Math.ceil(target / 2)) return 2
  if (correct >= Math.ceil(target / 4)) return 1
  return 0
}

/** Stars for one play, with the rule its game uses. */
export function playStars(play: {
  correct: number
  questions: number
  endless: boolean
  endlessStarRounds?: number | null
}): number {
  return play.endless
    ? endlessStarsFor(
        play.correct,
        play.questions,
        play.endlessStarRounds ?? DEFAULT_ENDLESS_STAR_ROUNDS,
      )
    : starsFor(play.correct, play.questions)
}
