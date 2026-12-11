import {
  ASSIGNMENT_STATUS_LABEL,
  assignmentStatus,
  goalProgressKey,
  isForStudent,
} from '@/lib/assignments'
import type { ClassStudent } from '@/lib/classes'
import type { FinishedPlay, GameInstance } from '@/lib/games'
import { studentsNeedingHelp } from '@/lib/insights'
import { averagePercent } from '@/lib/results'

/**
 * The gradebook as CSV rows: one row per student with plays, average, last played and why they
 * may need help (the Insights tab's reasons), then each game's best score and status.
 */
export function gradebookRows(
  students: readonly ClassStudent[],
  games: readonly GameInstance[],
  sessions: readonly FinishedPlay[],
  /** When each student first met each game's goal (`listGoalProgress`). */
  goalMet: ReadonlyMap<string, string>,
) {
  const reasons = new Map(
    studentsNeedingHelp(students, games, sessions).map((f) => [f.student.studentId, f.reasons]),
  )
  const header = [
    'Student',
    'Plays',
    'Average %',
    'Last played',
    'May need help',
    ...games.flatMap((g) => [`${g.title}: best`, `${g.title}: status`]),
  ]
  return [
    header,
    ...students.map((student) => {
      const own = sessions.filter((s) => s.student_id === student.studentId)
      return [
        student.displayName,
        own.length,
        averagePercent(own),
        // Sessions are newest first.
        own[0]?.completed_at.slice(0, 10) ?? '',
        (reasons.get(student.studentId) ?? []).join('; '),
        ...games.flatMap((game) => gameCells(game, student, own, goalMet)),
      ]
    }),
  ]
}

/** One game's two cells for one student: best score and status, or "Not assigned". */
function gameCells(
  game: GameInstance,
  student: ClassStudent,
  own: readonly FinishedPlay[],
  goalMet: ReadonlyMap<string, string>,
): string[] {
  const plays = own.filter((s) => s.game_instance_id === game.id)
  const best = plays.reduce<FinishedPlay | null>(
    (top, p) => (!top || p.score / p.total > top.score / top.total ? p : top),
    null,
  )
  if (!isForStudent(game, student.studentId)) return ['', 'Not assigned']
  return [
    best ? `${best.score}/${best.total}` : '',
    ASSIGNMENT_STATUS_LABEL[
      assignmentStatus(
        game.due_at,
        plays,
        goalMet.get(goalProgressKey(game.id, student.studentId)) ?? null,
      )
    ],
  ]
}
