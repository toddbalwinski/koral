import { useState } from 'react'
import { ASSIGNMENT_STATUS_LABEL, assignmentStatus } from '@/lib/assignments'
import { removeStudent } from '@/lib/classes'
import type { ClassStudent } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { formatShortDate } from '@/lib/dates'
import type { FinishedPlay, GameInstance } from '@/lib/games'

type StudentsPanelProps = {
  classId: string
  joinCode: string
  students: ClassStudent[]
  games: GameInstance[]
  sessions: FinishedPlay[]
  onChanged: () => void
}

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

export function StudentsPanel({
  classId,
  joinCode,
  students,
  games,
  sessions,
  onChanged,
}: StudentsPanelProps) {
  const [error, setError] = useState<string | null>(null)

  async function handleRemove(student: ClassStudent) {
    if (!window.confirm(`Remove ${student.displayName} from this class?`)) return
    try {
      await removeStudent(classId, student.studentId)
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  if (students.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-state-icon" aria-hidden="true">
          🐚
        </p>
        <p>No students yet.</p>
        <p className="muted">
          Ask students to sign in to Koral as a student and enter the class code{' '}
          <strong>{joinCode}</strong>.
        </p>
      </div>
    )
  }

  return (
    <div className="panel">
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="card table-card">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Student</th>
              <th scope="col">Joined</th>
              <th scope="col">Games played</th>
              <th scope="col">Average score</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => {
              const plays = sessions.filter((s) => s.student_id === student.studentId)
              const average = plays.length
                ? Math.round(
                    (plays.reduce((acc, s) => acc + s.score / s.total, 0) / plays.length) * 100,
                  )
                : null
              return (
                <tr key={student.studentId}>
                  <td>{student.displayName}</td>
                  <td>{dateFormat.format(new Date(student.joinedAt))}</td>
                  <td>{plays.length}</td>
                  <td>{average === null ? '—' : `${average}%`}</td>
                  <td className="table-actions">
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => void handleRemove(student)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {games.length > 0 && (
        <div className="card table-card">
          <table className="table">
            <caption className="table-caption">Assignments</caption>
            <thead>
              <tr>
                <th scope="col">Student</th>
                {games.map((game) => {
                  const done = students.filter((student) =>
                    sessions.some(
                      (s) => s.game_instance_id === game.id && s.student_id === student.studentId,
                    ),
                  ).length
                  return (
                    <th scope="col" key={game.id}>
                      {game.title}
                      <span className="table-sub">
                        {game.due_at ? `Due ${formatShortDate(game.due_at)} · ` : ''}
                        {done} of {students.length} played
                      </span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.studentId}>
                  <th scope="row">{student.displayName}</th>
                  {games.map((game) => {
                    const status = assignmentStatus(
                      game.due_at,
                      sessions.filter(
                        (s) => s.game_instance_id === game.id && s.student_id === student.studentId,
                      ),
                    )
                    return (
                      <td key={game.id}>
                        <span className={`status status--${status}`}>
                          {ASSIGNMENT_STATUS_LABEL[status]}
                        </span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
