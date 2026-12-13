import { useState } from 'react'
import { adminPeople } from '@/lib/adminApi'
import type { AdminPerson } from '@/lib/adminApi'
import { errorMessage } from '@/lib/errors'
import type { UserRole } from '@/lib/types'

/** Finds one teacher or student by name or email and hands them back. */
export function PersonPicker({
  role,
  label,
  action,
  onPick,
}: {
  role: UserRole
  label: string
  /** The button beside each person found: "Add", "Give the class". */
  action: string
  onPick: (person: AdminPerson) => void
}) {
  const [text, setText] = useState('')
  const [found, setFound] = useState<AdminPerson[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="person-picker">
      <form
        className="admin-search"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          setError(null)
          adminPeople(text.trim(), role, 0).then(
            (page) => setFound(page.rows.slice(0, 8)),
            (err: unknown) => setError(errorMessage(err)),
          )
        }}
      >
        <label className="field">
          <span>{label}</span>
          <input
            type="search"
            value={text}
            placeholder="Name or email"
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button type="submit" className="button button--secondary" disabled={!text.trim()}>
          Find
        </button>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {found?.length === 0 && <p className="muted">No {role} matches.</p>}
      {found && found.length > 0 && (
        <ul className="admin-log">
          {found.map((p) => (
            <li key={p.id}>
              <span>
                <strong>{p.name}</strong> <span className="muted">{p.email}</span>
              </span>
              <button
                type="button"
                className="button button--secondary button--small"
                onClick={() => {
                  setFound(null)
                  setText('')
                  onPick(p)
                }}
              >
                {action}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
