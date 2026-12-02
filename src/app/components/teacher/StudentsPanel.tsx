import { useState } from 'react'
import { Avatar } from '@/app/components/GameCover'
import { Link } from '@/app/components/Link'
import { useAsync } from '@/app/hooks/useAsync'
import {
  ASSIGNMENT_STATUS_LABEL,
  assignmentStatus,
  goalProgressKey,
  isForStudent,
} from '@/lib/assignments'
import { removeStudent, setStudentSupports, supportsSummary } from '@/lib/classes'
import type { ClassStudent, Supports } from '@/lib/classes'
import { downloadCsv } from '@/lib/csv'
import { errorMessage } from '@/lib/errors'
import { formatShortDate } from '@/lib/dates'
import type { FinishedPlay, GameInstance } from '@/lib/games'
import { studentsNeedingHelp } from '@/lib/insights'
import { averagePercent, listGoalProgress } from '@/lib/results'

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
        ...games.flatMap((game) => {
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
        }),
      ]
    }),
  ]
}

/** Edits one student's supports: extra time, read-aloud always on, fewer choices. */
function SupportsEditor({
  student,
  onSave,
  onCancel,
}: {
  student: ClassStudent
  onSave: (supports: Supports) => Promise<void>
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(student.supports)
  const [saving, setSaving] = useState(false)
  return (
    <form
      className="supports-editor"
      aria-label={`Supports for ${student.displayName}`}
      onSubmit={(e) => {
        e.preventDefault()
        setSaving(true)
        void onSave(draft).finally(() => setSaving(false))
      }}
    >
      <label>
        Time limit{' '}
        <select
          value={draft.extraTime}
          onChange={(e) => setDraft({ ...draft, extraTime: Number(e.target.value) })}
        >
          <option value={1}>Standard</option>
          <option value={1.5}>1.5× time</option>
          <option value={2}>2× time</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={draft.readAloud}
          onChange={(e) => setDraft({ ...draft, readAloud: e.target.checked })}
        />{' '}
        Read questions aloud
      </label>
      <label>
        <input
          type="checkbox"
          checked={draft.fewerChoices}
          onChange={(e) => setDraft({ ...draft, fewerChoices: e.target.checked })}
        />{' '}
        Fewer choices (one wrong answer removed)
      </label>
      <span className="supports-editor-actions">
        <button type="submit" className="button button--primary button--small" disabled={saving}>
          Save
        </button>
        <button type="button" className="button button--ghost button--small" onClick={onCancel}>
          Cancel
        </button>
      </span>
    </form>
  )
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
  const [editing, setEditing] = useState<string | null>(null)
  // Completed means the goal was met (game-design §9); reloaded when plays change.
  const progress = useAsync(() => listGoalProgress(classId), [classId, sessions.length])
  const goalMet = progress.data ?? new Map<string, string>()
  // Until goal progress loads, a played game's status isn't known (it would look "not met").
  const statusReady = progress.data !== undefined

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
      {progress.error ? (
        <p className="form-error" role="alert">
          Couldn't load who met each game's goal: {errorMessage(progress.error)}
        </p>
      ) : null}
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
          disabled={!statusReady}
          onClick={() =>
            downloadCsv(
              `${className} gradebook.csv`,
              gradebookRows(students, games, sessions, goalMet),
            )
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
              <th scope="col">Supports</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => {
              const plays = sessions.filter((s) => s.student_id === student.studentId)
              const average = averagePercent(plays)
              const summary = supportsSummary(student.supports)
              return [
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
                  <td>
                    {summary ?? <span className="dash">—</span>}{' '}
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      aria-expanded={editing === student.studentId}
                      aria-label={`Change supports for ${student.displayName}`}
                      onClick={() =>
                        setEditing(editing === student.studentId ? null : student.studentId)
                      }
                    >
                      {summary ? 'Change' : 'Add'}
                    </button>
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
                </tr>,
                editing === student.studentId && (
                  <tr key={`${student.studentId}-supports`} className="supports-row">
                    <td colSpan={6}>
                      <SupportsEditor
                        student={student}
                        onCancel={() => setEditing(null)}
                        onSave={async (supports) => {
                          try {
                            await setStudentSupports(classId, student.studentId, supports)
                            setEditing(null)
                            onChanged()
                          } catch (err) {
                            setError(errorMessage(err))
                          }
                        }}
                      />
                    </td>
                  </tr>
                ),
              ]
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
                  const forWhom = students.filter((student) =>
                    isForStudent(game, student.studentId),
                  )
                  const done = forWhom.filter((student) =>
                    sessions.some(
                      (s) => s.game_instance_id === game.id && s.student_id === student.studentId,
                    ),
                  ).length
                  return (
                    <th scope="col" key={game.id}>
                      {game.title}
                      <span className="table-sub">
                        {game.due_at ? `Due ${formatShortDate(game.due_at)} · ` : ''}
                        {done} of {forWhom.length} played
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
                    if (!isForStudent(game, student.studentId)) {
                      return (
                        <td key={game.id}>
                          <span className="dash" title="Not assigned to this student">
                            —
                          </span>
                        </td>
                      )
                    }
                    const status = assignmentStatus(
                      game.due_at,
                      sessions.filter(
                        (s) => s.game_instance_id === game.id && s.student_id === student.studentId,
                      ),
                      goalMet.get(goalProgressKey(game.id, student.studentId)) ?? null,
                    )
                    return (
                      <td key={game.id}>
                        {statusReady || status === 'not-started' ? (
                          <span className={`status status--${status}`}>
                            {ASSIGNMENT_STATUS_LABEL[status]}
                          </span>
                        ) : (
                          <span className="dash">…</span>
                        )}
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
