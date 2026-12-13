import { useState } from 'react'
import { PersonPicker } from '@/app/components/admin/PersonPicker'
import { useAsync } from '@/app/hooks/useAsync'
import {
  adminAddStudent,
  adminClassStudents,
  adminDeleteClass,
  adminRemoveStudent,
  adminUpdateClass,
  viewAs,
} from '@/lib/adminApi'
import type { AdminClass } from '@/lib/adminApi'
import { errorMessage } from '@/lib/errors'
import { GRADE_LEVELS } from '@/lib/types'
import type { GradeLevel } from '@/lib/types'

/** One class opened on the admin page: name, grade, teacher, its students, and deleting it. */
export function AdminClassEditor({
  klass,
  onPerson,
  onChanged,
  onDeleted,
}: {
  klass: AdminClass
  onPerson: (email: string) => void
  onChanged: () => void
  onDeleted: () => void
}) {
  const [name, setName] = useState(klass.name)
  const [grade, setGrade] = useState(klass.gradeLevel)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const students = useAsync(() => adminClassStudents(klass.id), [klass.id])

  async function run(change: () => Promise<void>, done: string, after: () => void = onChanged) {
    setBusy(true)
    setMessage(null)
    try {
      await change()
      setMessage({ ok: true, text: done })
      after()
    } catch (err) {
      setMessage({ ok: false, text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const reload = () => {
    students.reload()
    onChanged()
  }

  return (
    <div className="admin-editor">
      {message && (
        <p className={message.ok ? 'success' : 'form-error'} role={message.ok ? 'status' : 'alert'}>
          {message.text}
        </p>
      )}
      <form
        className="admin-search"
        onSubmit={(e) => {
          e.preventDefault()
          void run(
            () =>
              adminUpdateClass(klass.id, {
                name: name.trim(),
                gradeLevel: grade,
                teacherId: klass.teacherId,
              }),
            'Saved.',
          )
        }}
      >
        <label className="field">
          <span>Class name</span>
          <input value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Grade</span>
          <select value={grade} onChange={(e) => setGrade(Number(e.target.value) as GradeLevel)}>
            {GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>
                Grade {g}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="button button--secondary"
          disabled={
            busy || !name.trim() || (name.trim() === klass.name && grade === klass.gradeLevel)
          }
        >
          Save
        </button>
      </form>

      <PersonPicker
        role="teacher"
        label="Give this class to another teacher"
        action="Give the class"
        onPick={(p) => {
          if (!window.confirm(`Give "${klass.name}" to ${p.name}? Its games and results go too.`))
            return
          void run(
            () =>
              adminUpdateClass(klass.id, {
                name: klass.name,
                gradeLevel: klass.gradeLevel,
                teacherId: p.id,
              }),
            `${p.name} teaches this class now.`,
          )
        }}
      />

      <section className="insight-block" aria-label={`Students in ${klass.name}`}>
        <h3 className="section-title">
          Students <span className="muted num">{students.data?.length ?? ''}</span>
        </h3>
        {students.error ? (
          <p className="form-error" role="alert">
            {errorMessage(students.error)}
          </p>
        ) : null}
        {students.data?.length === 0 && <p className="muted">No students yet.</p>}
        <ul className="admin-log">
          {(students.data ?? []).map((s) => (
            <li key={s.id}>
              <span>
                <button type="button" className="link-button" onClick={() => onPerson(s.email)}>
                  {s.name}
                </button>{' '}
                <span className="muted">
                  {s.email} · {s.plays} {s.plays === 1 ? 'play' : 'plays'}
                </span>
              </span>
              <span className="button-row">
                <button
                  type="button"
                  className="button button--secondary button--small"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => viewAs({ id: s.id, role: 'student', name: s.name }),
                      'Opening…',
                      () => {},
                    )
                  }
                >
                  View as<span className="visually-hidden"> {s.name}</span>
                </button>
                <button
                  type="button"
                  className="button button--ghost button--small"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(`Take ${s.name} out of "${klass.name}"?`)) return
                    void run(
                      () => adminRemoveStudent(klass.id, s.id),
                      `${s.name} is out of the class.`,
                      reload,
                    )
                  }}
                >
                  Remove<span className="visually-hidden"> {s.name}</span>
                </button>
              </span>
            </li>
          ))}
        </ul>
        <PersonPicker
          role="student"
          label="Add a student"
          action="Add"
          onPick={(p) =>
            void run(() => adminAddStudent(klass.id, p.id), `${p.name} is in the class.`, reload)
          }
        />
      </section>

      <button
        type="button"
        className="button button--danger admin-delete"
        disabled={busy}
        onClick={() => {
          const typed = window.prompt(
            `Deleting "${klass.name}" deletes its ${klass.games} games and every result in them. ` +
              `This cannot be undone.\n\nType the class code (${klass.joinCode}) to confirm.`,
          )
          if (typed?.trim().toUpperCase() !== klass.joinCode) return
          void run(() => adminDeleteClass(klass.id), 'Deleted.', onDeleted)
        }}
      >
        Delete this class
      </button>
    </div>
  )
}
