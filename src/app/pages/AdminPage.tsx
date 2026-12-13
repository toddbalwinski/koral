import { useState } from 'react'
import logoUrl from '@/app/assets/koral-logo.svg'
import { AdminClasses } from '@/app/components/admin/AdminClasses'
import { AdminOverview } from '@/app/components/admin/AdminOverview'
import { AdminPeople } from '@/app/components/admin/AdminPeople'
import { Link } from '@/app/components/Link'
import { navigate } from '@/app/router'
import { adminSetRole } from '@/lib/adminApi'
import { signOut } from '@/lib/auth'
import { errorMessage } from '@/lib/errors'
import { getProfile } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'
import type { UserRole } from '@/lib/types'

type Tab = 'overview' | 'classes' | 'people'
const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'classes', label: 'Classes' },
  { id: 'people', label: 'People' },
]

/**
 * /admin, for Koral's own team (the admins table): every class, teacher and student, managing them,
 * and opening the app as any of them. The server checks each call; this page is only the controls.
 */
export function AdminPage({
  profile,
  onProfileChange,
}: {
  profile: Profile
  onProfileChange: (profile: Profile) => void
}) {
  const [tab, setTab] = useState<Tab>('overview')
  /** Jumping from a person to one of their classes (or back) fills in the other tab's search. */
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  function open(next: Tab, query = '') {
    setSearch(query)
    setTab(next)
  }

  /** Switches this admin's own account to the other side and goes there. */
  async function mySide(role: UserRole) {
    setError(null)
    try {
      if (profile.role !== role) await adminSetRole(profile.id, role)
      const next = await getProfile(profile.id)
      if (next) onProfileChange(next)
      navigate('/')
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <img src={logoUrl} alt="Koral" className="app-header-logo" width={96} height={34} />
        <p className="admin-badge">Admin</p>
        <div className="app-header-user">
          <span>My own account:</span>
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={() => void mySide('teacher')}
          >
            Teacher side
          </button>
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={() => void mySide('student')}
          >
            Student side
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="column admin">
        <header className="title-row">
          <h1 className="greeting">Everything in Koral</h1>
          <p className="lede">
            Open any account as its owner sees it, and manage classes, teachers and students. What
            you do here is recorded.{' '}
            <Link to="/" className="link-button">
              Back to my account
            </Link>
          </p>
        </header>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              className="tab"
              aria-selected={t.id === tab}
              onClick={() => open(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'overview' && <AdminOverview />}
        {tab === 'classes' && (
          <AdminClasses key={search} initialSearch={search} onPerson={(q) => open('people', q)} />
        )}
        {tab === 'people' && (
          <AdminPeople
            key={search}
            initialSearch={search}
            onClass={(q) => open('classes', q)}
            myId={profile.id}
          />
        )}
      </main>
    </div>
  )
}
