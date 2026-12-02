import type { FinishedPlay } from '@/lib/games'

/** Whether a game is for this student: games for a group name their students; the rest are for everyone. */
export function isForStudent(
  game: { student_ids?: readonly string[] | null },
  studentId: string,
): boolean {
  return !game.student_ids || game.student_ids.includes(studentId)
}

export type AssignmentStatus = 'completed' | 'late' | 'not-met' | 'not-started'

export const ASSIGNMENT_STATUS_LABEL: Record<AssignmentStatus, string> = {
  completed: 'Completed',
  late: 'Late',
  'not-met': 'Goal not met yet',
  'not-started': 'Not started',
}

/** The key for a game and student in the class goal progress (`listGoalProgress`). */
export function goalProgressKey(gameId: string, studentId: string): string {
  return `${gameId}:${studentId}`
}

/**
 * A student's status on one game (game-design §9). `metAt` is when their first play that met the
 * game's goal finished (class_goal_progress), or null if none has. Completed: met on or before the
 * due date (or met at all, with no due date). Late: first met after it. Goal not met yet: played
 * without meeting it. Not started: no finished play.
 */
export function assignmentStatus(
  dueAt: string | null,
  plays: readonly FinishedPlay[],
  metAt: string | null,
): AssignmentStatus {
  if (plays.length === 0) return 'not-started'
  if (metAt === null) return 'not-met'
  if (!dueAt) return 'completed'
  return new Date(metAt).getTime() <= new Date(dueAt).getTime() ? 'completed' : 'late'
}
