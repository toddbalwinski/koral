import type { FinishedPlay } from '@/lib/games'

export type AssignmentStatus = 'completed' | 'late' | 'not-started'

export const ASSIGNMENT_STATUS_LABEL: Record<AssignmentStatus, string> = {
  completed: 'Completed',
  late: 'Late',
  'not-started': 'Not started',
}

/**
 * Completed if the student finished the game at or before its due date (or at all,
 * when there is no due date); Late if their first finish came after it.
 */
export function assignmentStatus(
  dueAt: string | null,
  plays: readonly FinishedPlay[],
): AssignmentStatus {
  if (plays.length === 0) return 'not-started'
  if (!dueAt) return 'completed'
  const due = new Date(dueAt).getTime()
  return plays.some((p) => new Date(p.completed_at).getTime() <= due) ? 'completed' : 'late'
}
