import { useState } from 'react'
import { Avatar } from '@/app/components/GameCover'
import { Link } from '@/app/components/Link'
import { ASSIGNMENT_STATUS_LABEL, assignmentStatus } from '@/lib/assignments'
import { removeStudent } from '@/lib/classes'
import type { ClassStudent } from '@/lib/classes'
import { downloadCsv } from '@/lib/csv'
import { errorMessage } from '@/lib/errors'
import { formatShortDate } from '@/lib/dates'
import type { FinishedPlay, GameInstance } from '@/lib/games'
import { studentsNeedingHelp } from '@/lib/insights'
import { averagePercent } from '@/lib/results'

type StudentsPanelProps = {
  classId: string
  /** For the gradebook's file name. */
  className: string
  joinCode: string
  students: ClassStudent[]
  games: GameInstance[]
  sessions: FinishedPlay[]
  onChanged: () => void
}

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

/**
 * The gradebook as CSV rows: one row per student with plays, average, last played and why they
 * may need help (the Insights tab's reasons), then each game's best score and status.
 */
function gradebookRows(
  students: readonly ClassStudent[],
  games: readonly GameInstance[],
  sessions: readonly FinishedPlay[],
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
        ...games.flatMap((game) => {
          const plays = own.filter((s) => s.game_instance_id === game.id)
          const best = plays.reduce<FinishedPlay | null>(
            (top, p) => (!top || p.score / p.total > top.score / top.total ? p : top),
            null,
          )
          return [
            best ? `${best.score}/${best.total}` : '',
            ASSIGNMENT_STATUS_LABEL[assignmentStatus(game.due_at, plays)],
          ]
        }),
      ]
    }),
  ]
}

export function StudentsPanel({
  classId,
  className,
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
        <p>
          No students yet. Ask them to sign in to Koral as a student and type the class code{' '}
          <strong className="join-code-value">{joinCode}</strong>.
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
      <div className="panel-head">
        <h2 className="section-title">Roster</h2>
        <button
          type="button"
          className="button button--secondary button--small"
          onClick={() =>
            downloadCsv(`${className} gradebook.csv`, gradebookRows(students, games, sessions))
          }
        >
          Download gradebook (CSV)
        </button>
      </div>
      <div className="card table-card">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Student</th>
              <th scope="col">Joined</th>
              <th scope="col" className="num">
                Games played
              </th>
              <th scope="col" className="num">
                Average score
              </th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => {
              const plays = sessions.filter((s) => s.student_id === student.studentId)
              const average = averagePercent(plays)
              return (
                <tr key={student.studentId}>
                  <td>
                    <Link
                      to={`/classes/${classId}/students/${student.studentId}`}
                      className="person"
                    >
                      <Avatar id={student.studentId} name={student.displayName} />
                      {student.displayName}
                    </Link>
                  </td>
                  <td className="muted">{dateFormat.format(new Date(student.joinedAt))}</td>
                  <td className="num">{plays.length}</td>
                  <td className="num">
                    {average === null ? <span className="dash">—</span> : `${average}%`}
                  </td>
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
                  <th scope="row">
                    <span className="person">
                      <Avatar id={student.studentId} name={student.displayName} />
                      {student.displayName}
                    </span>
                  </th>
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
