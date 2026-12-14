import { useAsync } from '@/app/hooks/useAsync'
import { streak } from '@/lib/badges'
import { listClasses, myClassTeachers } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { classReport } from '@/lib/classReport'
import { byDueDate } from '@/lib/dates'
import { listFolders } from '@/lib/folders'
import { studentShelf, withMarks } from '@/lib/gameShelf'
import { listGamesForClasses, listPlaySessions } from '@/lib/games'
import type { GameInstance } from '@/lib/games'
import { playLock } from '@/lib/playLimits'
import { listPlayAnswers } from '@/lib/results'
import { todaysReview } from '@/lib/review'
import { loadMyCosmetics } from '@/lib/shop'
import { listMyMarks } from '@/lib/studentMarks'
import { bestPlay, bestPointsOf, missedQuestionIds, playsOfGame } from '@/lib/studentPlays'

/**
 * Everything the student home loads: classes, their games, the student's plays and practice
 * rounds, today's review, coins and cosmetics, and the answers of each game's latest play.
 * Each list reloads when the one it depends on changes.
 *
 * `me` matters for an admin on their own student side (Admin -> Student side): the server still shows
 * them the classes they teach and everyone's plays there, so plays are narrowed to their own.
 */
export function useStudentGames(me: string) {
  const classes = useAsync(listClasses, [])
  const classIds = (classes.data ?? []).map((c) => c.id)
  const games = useAsync(() => listGamesForClasses(classIds), [classIds.join(',')])
  const folders = useAsync(() => listFolders(classIds), [classIds.join(',')])
  // The student's own folders and marks (pins, archive). Without them the games show unmarked.
  const myFolders = useAsync(() => listFolders(classIds, 'student_folders'), [classIds.join(',')])
  const marks = useAsync(() => listMyMarks(classIds), [classIds.join(',')])
  // Nice to have on the cards; without it they show the grade.
  const teachers = useAsync(
    () => (classIds.length ? myClassTeachers() : Promise.resolve({})),
    [classIds.join(',')],
  )
  const gameIds = (games.data ?? []).map((g) => g.id)
  const sessions = useAsync(
    () => listPlaySessions(gameIds, { studentId: me }),
    [gameIds.join(','), me],
  )
  // Practice and review rounds: for the streak and badges (they're never shown as scores).
  const practice = useAsync(
    () => listPlaySessions(gameIds, { practice: true, studentId: me }),
    [gameIds.join(','), me],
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

  const allGames = [...(games.data ?? [])].sort(byDueDate)

  const bestScore = (gameId: string) => bestPlay(playsOf(gameId))
  const bestPoints = (gameId: string) => bestPointsOf(playsOf(gameId))
  /** Why the game can't be started now ("Closed", ...), or null. Practice is never locked. */
  const lockOf = (game: GameInstance) => playLock(game, playsOf(game.id).length)
  const lockOfId = (gameId: string) => {
    const game = (games.data ?? []).find((g) => g.id === gameId)
    return game ? lockOf(game) : null
  }
  /** One class's games, with the student's own marks: still to do, and finished. */
  const shelfOf = (classId: string) =>
    studentShelf(
      withMarks(
        allGames.filter((g) => g.class_id === classId),
        marks.data ?? [],
      ),
      (id) => playsOf(id).length > 0,
    )
  const reportOf = (klass: ClassRow) => classReport(klass, allGames, sessions.data ?? [])
  /** An admin on their student side, in a class they teach: its games play as previews. */
  const teaches = (classId: string) =>
    (classes.data ?? []).some((c) => c.id === classId && c.teacher_id === me)
  const teacherOf = (classId: string): string | null =>
    (teachers.data as Record<string, string> | undefined)?.[classId] || null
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
    folders: folders.data ?? [],
    myFolders,
    marks,
    allGames,
    error: classes.error ?? games.error,
    bestScore,
    bestPoints,
    lockOf,
    lockOfId,
    missedIn,
    shelfOf,
    reportOf,
    teacherOf,
    teaches,
  }
}

export type StudentGames = ReturnType<typeof useStudentGames>
