import { NameEditor } from '@/app/components/teacher/NameEditor'
import { RosterRow } from '@/app/components/teacher/RosterRow'
import { SupportsEditor } from '@/app/components/teacher/SupportsEditor'
import type { ClassStudent, Supports } from '@/lib/classes'
import type { FinishedPlay } from '@/lib/games'

/** Which student's supports or name is open, in a row under theirs. */
export type Editing = { id: string; kind: 'supports' | 'name' }

type RosterTableProps = {
  classId: string
  students: readonly ClassStudent[]
  sessions: readonly FinishedPlay[]
  isEditing: (student: ClassStudent, kind: Editing['kind']) => boolean
  onEdit: (editing: Editing | null) => void
  onToggleNameFlag: (student: ClassStudent) => void
  onRemove: (student: ClassStudent) => void
  onDeleteData: (student: ClassStudent) => void
  onSaveName: (student: ClassStudent, name: string) => Promise<void>
  onSaveSupports: (student: ClassStudent, supports: Supports) => Promise<void>
}

/** The roster: one row per student, with a name or supports editor under the one being edited. */
export function RosterTable({
  classId,
  students,
  sessions,
  isEditing,
  onEdit,
  onToggleNameFlag,
  onRemove,
  onDeleteData,
  onSaveName,
  onSaveSupports,
}: RosterTableProps) {
  return (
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
          {students.map((student) => [
            <RosterRow
              key={student.studentId}
              classId={classId}
              student={student}
              plays={sessions.filter((s) => s.student_id === student.studentId)}
              supportsOpen={isEditing(student, 'supports')}
              onToggleSupports={() =>
                onEdit(
                  isEditing(student, 'supports')
                    ? null
                    : { id: student.studentId, kind: 'supports' },
                )
              }
              onRename={() => onEdit({ id: student.studentId, kind: 'name' })}
              onToggleNameFlag={() => onToggleNameFlag(student)}
              onRemove={() => onRemove(student)}
              onDeleteData={() => onDeleteData(student)}
            />,
            isEditing(student, 'name') && (
              <tr key={`${student.studentId}-name`} className="supports-row">
                <td colSpan={6}>
                  <NameEditor
                    student={student}
                    onCancel={() => onEdit(null)}
                    onSave={(name) => onSaveName(student, name)}
                  />
                </td>
              </tr>
            ),
            isEditing(student, 'supports') && (
              <tr key={`${student.studentId}-supports`} className="supports-row">
                <td colSpan={6}>
                  <SupportsEditor
                    student={student}
                    onCancel={() => onEdit(null)}
                    onSave={(supports) => onSaveSupports(student, supports)}
                  />
                </td>
              </tr>
            ),
          ])}
        </tbody>
      </table>
    </div>
  )
}
