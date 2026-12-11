import { useState } from 'react'
import { AssignmentsTable } from '@/app/components/teacher/AssignmentsTable'
import { RosterTable } from '@/app/components/teacher/RosterTable'
import type { Editing } from '@/app/components/teacher/RosterTable'
import { useAsync } from '@/app/hooks/useAsync'
import { useMenuDismiss } from '@/app/hooks/useMenuDismiss'
import { useRosterActions } from '@/app/hooks/useRosterActions'
import { renameStudent, setStudentSupports } from '@/lib/classes'
import type { ClassStudent } from '@/lib/classes'
import { downloadCsv } from '@/lib/csv'
import { errorMessage } from '@/lib/errors'
import type { FinishedPlay, GameInstance } from '@/lib/games'
import { gradebookRows } from '@/lib/gradebook'
import { listGoalProgress } from '@/lib/results'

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

export function StudentsPanel({
  classId,
  className,
  joinCode,
  students,
  games,
  sessions,
  onChanged,
}: StudentsPanelProps) {
  const { error, setError, notice, act, remove, deleteData, toggleNameFlag } = useRosterActions(
    classId,
    className,
    onChanged,
  )
  // The student whose supports or name is open for editing, in a row under theirs.
  const [editing, setEditing] = useState<Editing | null>(null)
  useMenuDismiss()
  // Completed means the goal was met (game-design §9); reloaded when plays change.
  const progress = useAsync(() => listGoalProgress(classId), [classId, sessions.length])
  const goalMet = progress.data ?? new Map<string, string>()
  // Until goal progress loads, a played game's status isn't known (it would look "not met").
  const statusReady = progress.data !== undefined
  const isEditing = (student: ClassStudent, kind: 'supports' | 'name') =>
    editing?.id === student.studentId && editing.kind === kind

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
      {notice && (
        <p className="success" role="status">
          {notice}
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
      <RosterTable
        classId={classId}
        students={students}
        sessions={sessions}
        isEditing={isEditing}
        onEdit={setEditing}
        onToggleNameFlag={toggleNameFlag}
        onRemove={remove}
        onDeleteData={deleteData}
        onSaveName={(student, name) =>
          act(async () => {
            await renameStudent(student.studentId, name)
            setEditing(null)
          })
        }
        onSaveSupports={async (student, supports) => {
          try {
            await setStudentSupports(classId, student.studentId, supports)
            setEditing(null)
            onChanged()
          } catch (err) {
            setError(errorMessage(err))
          }
        }}
      />

      {games.length > 0 && (
        <AssignmentsTable
          students={students}
          games={games}
          sessions={sessions}
          goalMet={goalMet}
          statusReady={statusReady}
        />
      )}
    </div>
  )
}
