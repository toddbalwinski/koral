import { useState } from 'react'
import { AdminClassEditor } from '@/app/components/admin/AdminClassEditor'
import { AdminPager, AdminSearch } from '@/app/components/admin/AdminSearch'
import { useAsync } from '@/app/hooks/useAsync'
import { adminClasses, viewAs } from '@/lib/adminApi'
import { errorMessage } from '@/lib/errors'

/** Every class: find one, open its teacher's view, or manage it and its students. */
export function AdminClasses({
  initialSearch,
  onPerson,
}: {
  initialSearch: string
  onPerson: (email: string) => void
}) {
  const [search, setSearch] = useState(initialSearch)
  const [page, setPage] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const classes = useAsync(() => adminClasses(search, page), [search, page])
  const rows = classes.data?.rows ?? []

  return (
    <div className="panel">
      <AdminSearch
        label="Class, code or teacher"
        initial={initialSearch}
        onSearch={(text) => {
          setSearch(text)
          setPage(0)
        }}
      />
      {(error !== null || Boolean(classes.error)) && (
        <p className="form-error" role="alert">
          {error ?? errorMessage(classes.error)}
        </p>
      )}
      {classes.loading ? (
        <p className="muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="empty-state">No class matches.</p>
      ) : (
        <ul className="admin-list">
          {rows.map((c) => (
            <li key={c.id} className="card">
              <div className="admin-class">
                <div>
                  <h2 className="section-title">{c.name}</h2>
                  <p className="muted num">
                    Grade {c.gradeLevel} · Code {c.joinCode} · {c.students}{' '}
                    {c.students === 1 ? 'student' : 'students'} · {c.games}{' '}
                    {c.games === 1 ? 'game' : 'games'} · {c.playsThisWeek} plays this week
                  </p>
                  <p>
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => onPerson(c.teacherEmail)}
                    >
                      {c.teacherName}
                    </button>{' '}
                    <span className="muted">{c.teacherEmail}</span>
                  </p>
                </div>
                <div className="button-row">
                  <button
                    type="button"
                    className="button button--secondary button--small"
                    onClick={() => {
                      setError(null)
                      viewAs({ id: c.teacherId, role: 'teacher', name: c.teacherName }).catch(
                        (err: unknown) => setError(errorMessage(err)),
                      )
                    }}
                  >
                    View as teacher
                  </button>
                  <button
                    type="button"
                    className="button button--secondary button--small"
                    aria-expanded={openId === c.id}
                    onClick={() => setOpenId(openId === c.id ? null : c.id)}
                  >
                    {openId === c.id ? 'Close' : 'Manage'}
                  </button>
                </div>
              </div>
              {openId === c.id && (
                <AdminClassEditor
                  klass={c}
                  onPerson={onPerson}
                  onChanged={classes.reload}
                  onDeleted={() => {
                    setOpenId(null)
                    classes.reload()
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <AdminPager page={page} total={classes.data?.total ?? 0} onPage={setPage} />
    </div>
  )
}
