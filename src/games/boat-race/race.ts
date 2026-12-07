// The numbers behind the race, kept separate from the drawing so they can be tested.

/** Share of one question's stretch of track the player covers for a right and a wrong answer. */
const PLAYER_GAIN = { right: 1, wrong: 0.25 }
/** How much of each question's stretch the computer boats cover on average (slowest to fastest). */
const COMPUTER_PACE = [0.62, 0.74, 0.86]
const COMPUTER_JITTER = 0.12
/** Extra pace per answer in the player's streak (up to 3): the rivals push back when you pull ahead. */
const RIVAL_PUSH = 0.04

export const COMPUTER_BOATS = COMPUTER_PACE.length

/** Progress (0 to 1 over the whole game) the player gains from one answer. */
export function playerGain(correct: boolean, questions: number): number {
  return (correct ? PLAYER_GAIN.right : PLAYER_GAIN.wrong) / questions
}

/**
 * Progress a computer boat gains on one question: a steady pace with some variety, the same every game,
 * plus a push while the player is on a streak (`streak` right in a row).
 */
export function computerGain(
  boat: number,
  questionIndex: number,
  questions: number,
  streak = 0,
): number {
  const wobble = (((questionIndex * 37 + boat * 101) % 100) / 100 - 0.5) * 2 * COMPUTER_JITTER
  const push = RIVAL_PUSH * Math.min(Math.max(streak, 0), 3)
  return (COMPUTER_PACE[boat] + wobble + push) / questions
}

/** The player's finishing place (0 is first) given everyone's progress; the player wins ties. */
export function playerPlace(player: number, computer: readonly number[]): number {
  return computer.filter((progress) => progress > player).length
}
