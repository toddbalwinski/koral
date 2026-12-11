import { Avatar } from '@/app/components/GameCover'
import {
  ASSIGNMENT_STATUS_LABEL,
  assignmentStatus,
  goalProgressKey,
  isForStudent,
} from '@/lib/assignments'
import type { ClassStudent } from '@/lib/classes'
import { formatShortDate } from '@/lib/dates'
import type { FinishedPlay, GameInstance } from '@/lib/games'

type AssignmentsTableProps = {
  students: readonly ClassStudent[]
  games: readonly GameInstance[]
  sessions: readonly FinishedPlay[]
  /** When each student first met each game's goal (`listGoalProgress`). */
  goalMet: ReadonlyMap<string, string>
  /** False until goal progress loads: a played game's status isn't known yet. */
  statusReady: boolean
}

/** Each game's status for each student, with how many have played it. */
export function AssignmentsTable({
  students,
  games,
  sessions,
  goalMet,
  statusReady,
}: AssignmentsTableProps) {
  return (
    <div className="card table-card">
      <table className="table">
        <caption className="table-caption">Assignments</caption>
        <thead>
          <tr>
            <th scope="col">Student</th>
            {games.map((game) => (
              <GameHeader key={game.id} game={game} students={students} sessions={sessions} />
            ))}
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student.studentId}>
              <th scope="row">
                <span className="person">
                  <Avatar id={student.studentId} name={student.displayName} />
                  {student.displayName}
                </span>
              </th>
              {games.map((game) => (
                <StatusCell
                  key={game.id}
                  game={game}
                  studentId={student.studentId}
                  sessions={sessions}
                  goalMet={goalMet}
                  statusReady={statusReady}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A game's column head: title, due date, and how many of its students have played. */
function GameHeader({
  game,
  students,
  sessions,
}: {
  game: GameInstance
  students: readonly ClassStudent[]
  sessions: readonly FinishedPlay[]
}) {
  const forWhom = students.filter((student) => isForStudent(game, student.studentId))
  const done = forWhom.filter((student) =>
    sessions.some((s) => s.game_instance_id === game.id && s.student_id === student.studentId),
  ).length
  return (
    <th scope="col">
      {game.title}
      <span className="table-sub">
        {game.due_at ? `Due ${formatShortDate(game.due_at)} · ` : ''}
        {done} of {forWhom.length} played
      </span>
    </th>
  )
}

/** One student's status on one game, a dash if it isn't theirs, or "…" while goals load. */
function StatusCell({
  game,
  studentId,
  sessions,
  goalMet,
  statusReady,
}: {
  game: GameInstance
  studentId: string
  sessions: readonly FinishedPlay[]
  goalMet: ReadonlyMap<string, string>
  statusReady: boolean
}) {
  if (!isForStudent(game, studentId)) {
    return (
      <td>
        <span className="dash" title="Not assigned to this student">
          —
        </span>
      </td>
    )
  }
  const status = assignmentStatus(
    game.due_at,
    sessions.filter((s) => s.game_instance_id === game.id && s.student_id === studentId),
    goalMet.get(goalProgressKey(game.id, studentId)) ?? null,
  )
  return (
    <td>
      {statusReady || status === 'not-started' ? (
        <span className={`status status--${status}`}>{ASSIGNMENT_STATUS_LABEL[status]}</span>
      ) : (
        <span className="dash">…</span>
      )}
    </td>
  )
}
