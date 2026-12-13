import { useState } from 'react'
import { AdminPager, AdminSearch } from '@/app/components/admin/AdminSearch'
import { MenuButton } from '@/app/components/MenuButton'
import { useAsync } from '@/app/hooks/useAsync'
import { useMenuDismiss } from '@/app/hooks/useMenuDismiss'
import {
  adminDeletePerson,
  adminPeople,
  adminRenamePerson,
  adminSetRole,
  viewAs,
} from '@/lib/adminApi'
import type { AdminPerson, RoleFilter } from '@/lib/adminApi'
import { formatShortDate } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { cleanName } from '@/lib/names'

const ROLE_LABEL = { teacher: 'Teacher', student: 'Student' } as const

/** Every account: find one, open the app as them, rename, change sides, or delete. */
export function AdminPeople({
  initialSearch,
  onClass,
  myId,
}: {
  initialSearch: string
  onClass: (name: string) => void
  myId: string
}) {
  const [search, setSearch] = useState(initialSearch)
  const [role, setRole] = useState<RoleFilter>(null)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const people = useAsync(() => adminPeople(search, role, page), [search, role, page])
  useMenuDismiss()

  async function run(change: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await change()
      people.reload()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function rename(person: AdminPerson) {
    const typed = window.prompt(`New name for ${person.name}`, person.name)
    if (typed === null) return
    const name = cleanName(typed)
    if (!name) return setError('A name is 1 to 40 letters.')
    void run(() => adminRenamePerson(person.id, name))
  }

  function remove(person: AdminPerson) {
    const teaches = person.classes.filter((c) => c.teaches).length
    const typed = window.prompt(
      `Deleting ${person.name} (${person.email}) deletes their account` +
        `${teaches ? `, the ${teaches} ${teaches === 1 ? 'class' : 'classes'} they teach, and every student result in ${teaches === 1 ? 'it' : 'them'}` : ' and everything they played'}. ` +
        `This cannot be undone.\n\nType their email to confirm.`,
    )
    if (typed?.trim().toLowerCase() !== person.email.toLowerCase()) return
    void run(() => adminDeletePerson(person.id))
  }

  const rows = people.data?.rows ?? []
  return (
    <div className="panel">
      <AdminSearch
        label="Name or email"
        initial={initialSearch}
        onSearch={(text) => {
          setSearch(text)
          setPage(0)
        }}
      >
        <label className="field">
          <span>Show</span>
          <select
            value={role ?? ''}
            onChange={(e) => {
              setRole((e.target.value || null) as RoleFilter)
              setPage(0)
            }}
          >
            <option value="">Everyone</option>
            <option value="teacher">Teachers</option>
            <option value="student">Students</option>
            <option value="none">No side picked</option>
          </select>
        </label>
      </AdminSearch>
      {(error !== null || Boolean(people.error)) && (
        <p className="form-error" role="alert">
          {error ?? errorMessage(people.error)}
        </p>
      )}
      {people.loading ? (
        <p className="muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="empty-state">Nobody matches.</p>
      ) : (
        <div className="table-card card admin-table">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Side</th>
                <th scope="col">Classes</th>
                <th scope="col" className="num">
                  Plays
                </th>
                <th scope="col">Last signed in</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.name}
                    <span className="table-sub muted">{p.email}</span>
                  </td>
                  <td>
                    {p.role ? ROLE_LABEL[p.role] : <span className="dash">Not picked</span>}
                    {p.isAdmin && (
                      <>
                        {' '}
                        <span className="pill">Admin</span>
                      </>
                    )}
                  </td>
                  <td className="admin-classes-cell">
                    {p.classes.length === 0 && <span className="dash">—</span>}
                    {p.classes.map((c) => (
                      <button
                        key={`${c.id}-${c.teaches}`}
                        type="button"
                        className="chip"
                        onClick={() => onClass(c.name)}
                      >
                        {c.name}
                      </button>
                    ))}
                  </td>
                  <td className="num">{p.plays}</td>
                  <td>
                    {p.lastSignInAt ? (
                      formatShortDate(p.lastSignInAt)
                    ) : (
                      <span className="dash">Never</span>
                    )}
                  </td>
                  <td className="table-actions">
                    <div className="button-row">
                      {p.role && !p.isAdmin && (
                        <button
                          type="button"
                          className="button button--secondary button--small"
                          disabled={busy}
                          onClick={() =>
                            void run(() => viewAs({ id: p.id, role: p.role!, name: p.name }))
                          }
                        >
                          View as<span className="visually-hidden"> {p.name}</span>
                        </button>
                      )}
                      <details className="menu">
                        <summary className="button button--ghost button--small">
                          More<span className="visually-hidden"> for {p.name}</span>
                        </summary>
                        <div className="menu-list">
                          <MenuButton disabled={busy} onPick={() => rename(p)}>
                            Rename
                          </MenuButton>
                          {p.id !== myId &&
                            (['teacher', 'student'] as const)
                              .filter((r) => r !== p.role)
                              .map((r) => (
                                <MenuButton
                                  key={r}
                                  disabled={busy}
                                  onPick={() => void run(() => adminSetRole(p.id, r))}
                                >
                                  Make a {r}
                                </MenuButton>
                              ))}
                          {!p.isAdmin && (
                            <MenuButton
                              className="menu-danger"
                              disabled={busy}
                              onPick={() => remove(p)}
                            >
                              Delete account
                            </MenuButton>
                          )}
                        </div>
                      </details>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AdminPager page={page} total={people.data?.total ?? 0} onPage={setPage} />
    </div>
  )
}
