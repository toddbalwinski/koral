import { useState } from 'react'
import { AppHeader } from '@/app/components/AppHeader'
import { ClassDetail } from '@/app/components/teacher/ClassDetail'
import { NewClassForm } from '@/app/components/teacher/NewClassForm'
import { useAsync } from '@/app/hooks/useAsync'
import { listClasses } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import type { Profile } from '@/lib/profiles'

export function TeacherDashboard({ profile }: { profile: Profile }) {
  const classes = useAsync(listClasses, [])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const list = classes.data ?? []
  const selected = list.find((c) => c.id === selectedId) ?? list[0]

  function handleCreated(created: ClassRow) {
    setCreating(false)
    setSelectedId(created.id)
    classes.reload()
  }

  let main
  if (classes.error) {
    main = (
      <p className="form-error" role="alert">
        {errorMessage(classes.error)}
      </p>
    )
  } else if (classes.loading) {
    main = <p className="muted">Loading your classes…</p>
  } else if (!selected) {
    main = (
      <div className="welcome">
        <h2>Welcome to Koral!</h2>
        <p className="muted">
          Start by making your first class. You'll get a code your students use to join.
        </p>
        <NewClassForm onCreated={handleCreated} />
      </div>
    )
  } else {
    main = <ClassDetail key={selected.id} classRow={selected} />
  }

  return (
    <div className="app-shell">
      <AppHeader profile={profile} />
      <div className="dashboard">
        <aside className="class-sidebar" aria-label="Your classes">
          <div className="class-sidebar-head">
            <h2>Classes</h2>
            {list.length > 0 && !creating && (
              <button
                type="button"
                className="button button--secondary button--small"
                onClick={() => setCreating(true)}
              >
                + New
              </button>
            )}
          </div>
          {creating && (
            <NewClassForm onCreated={handleCreated} onCancel={() => setCreating(false)} />
          )}
          <ul className="class-list">
            {list.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="class-list-item"
                  aria-current={c.id === selected?.id ? 'true' : undefined}
                  onClick={() => setSelectedId(c.id)}
                >
                  <span className="class-list-name">{c.name}</span>
                  <span className="muted">Grade {c.grade_level}</span>
                </button>
              </li>
            ))}
          </ul>
          {!classes.loading && list.length === 0 && <p className="muted">No classes yet.</p>}
        </aside>
        <main className="dashboard-main">{main}</main>
      </div>
    </div>
  )
}
