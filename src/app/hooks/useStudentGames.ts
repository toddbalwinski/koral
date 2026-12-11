import { useAsync } from '@/app/hooks/useAsync'
import { streak } from '@/lib/badges'
import { listClasses } from '@/lib/classes'
import { byDueDate } from '@/lib/dates'
import { listGamesForClasses, listPlaySessions } from '@/lib/games'
import type { GameInstance } from '@/lib/games'
import { playLock } from '@/lib/playLimits'
import { listPlayAnswers } from '@/lib/results'
import { todaysReview } from '@/lib/review'
import { loadMyCosmetics } from '@/lib/shop'
import { bestPlay, bestPointsOf, missedQuestionIds, playsOfGame } from '@/lib/studentPlays'

/**
 * Everything the student home loads: classes, their games, the student's plays and practice
 * rounds, today's review, coins and cosmetics, and the answers of each game's latest play.
 * Each list reloads when the one it depends on changes.
 */
export function useStudentGames() {
  const classes = useAsync(listClasses, [])
  const classIds = (classes.data ?? []).map((c) => c.id)
  const games = useAsync(() => listGamesForClasses(classIds), [classIds.join(',')])
  const gameIds = (games.data ?? []).map((g) => g.id)
  const sessions = useAsync(() => listPlaySessions(gameIds), [gameIds.join(',')])
  // Practice and review rounds: for the streak and badges (they're never shown as scores).
  const practice = useAsync(
    () => listPlaySessions(gameIds, { practice: true }),
    [gameIds.join(',')],
  )
  // Today's review: missed questions that are due again. Reloaded after every play.
  const review = useAsync(
    () => (gameIds.length ? todaysReview() : Promise.resolve([])),
    [gameIds.join(','), sessions.data?.length ?? 0, practice.data?.length ?? 0],
  )
  const days = streak(
    [...(sessions.data ?? []), ...(practice.data ?? [])].map((p) => p.completed_at),
  )
  // Coins and the shop show when any of the student's classes has rewards on (game-design §12).
  const rewardsOn = (classes.data ?? []).some((c) => c.rewards_enabled)
  const mine = useAsync(() => (rewardsOn ? loadMyCosmetics() : Promise.resolve(null)), [rewardsOn])

  const playsOf = (gameId: string) => playsOfGame(sessions.data ?? [], gameId)
  // The questions missed in each game's latest play, for "Practice N missed" on its card.
  const latestIds = (games.data ?? []).flatMap((g) => {
    const latest = playsOf(g.id)[0] // newest first
    return latest ? [latest.id] : []
  })
  const latestAnswers = useAsync(() => listPlayAnswers(latestIds), [latestIds.join(',')])

  const bestScore = (gameId: string) => bestPlay(playsOf(gameId))
  const bestPoints = (gameId: string) => bestPointsOf(playsOf(gameId))
  /** Why the game can't be started now ("Closed", ...), or null. Practice is never locked. */
  const lockOf = (game: GameInstance) => playLock(game, playsOf(game.id).length)
  const lockOfId = (gameId: string) => {
    const game = (games.data ?? []).find((g) => g.id === gameId)
    return game ? lockOf(game) : null
  }
  const missedIn = (gameId: string) =>
    missedQuestionIds(playsOf(gameId)[0], latestAnswers.data ?? [])

  return {
    classes,
    games,
    sessions,
    practice,
    review,
    mine,
    days,
    rewardsOn,
    classList: classes.data ?? [],
    allGames: [...(games.data ?? [])].sort(byDueDate),
    error: classes.error ?? games.error,
    bestScore,
    bestPoints,
    lockOf,
    lockOfId,
    missedIn,
  }
}

export type StudentGames = ReturnType<typeof useStudentGames>
