// Coins for one play (context/game-design.md §6). finish_play() computes and stores the real
// numbers in coin_ledger; this copy is for previews and tests. Change both together.

export const COINS_PER_NEW_RIGHT = 10
export const COINS_PER_STAR_LEVEL = 5

/** The most coins one game can ever pay a student: every question right once, and 3 star levels. */
export function maxCoins(questions: number): number {
  return COINS_PER_NEW_RIGHT * questions + COINS_PER_STAR_LEVEL * 3
}

/**
 * Coins a play earns: 10 for each question right for the first time in the student's plays of
 * the game (each counted once, even across endless rounds), and 5 for each star level above
 * their previous best. Practice plays earn nothing.
 */
export function playCoins(play: {
  rightIds: Iterable<string>
  alreadyRightIds: Iterable<string>
  stars: number
  previousBestStars: number
  practice?: boolean
}): { newRight: number; newStarLevels: number; coins: number } {
  if (play.practice) return { newRight: 0, newStarLevels: 0, coins: 0 }
  const already = new Set(play.alreadyRightIds)
  const newRight = new Set([...play.rightIds].filter((id) => !already.has(id))).size
  const newStarLevels = Math.max(0, play.stars - play.previousBestStars)
  return {
    newRight,
    newStarLevels,
    coins: COINS_PER_NEW_RIGHT * newRight + COINS_PER_STAR_LEVEL * newStarLevels,
  }
}
