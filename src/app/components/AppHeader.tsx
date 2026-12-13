import logoUrl from '@/app/assets/koral-logo.svg'
import { Link } from '@/app/components/Link'
import { usePath } from '@/app/router'
import { signOut } from '@/lib/auth'
import type { Profile } from '@/lib/profiles'

/** The student's plain top bar: wordmark, Home, My progress and Settings, who is signed in, and sign out. */
export function AppHeader({ profile, isAdmin = false }: { profile: Profile; isAdmin?: boolean }) {
  const path = usePath()
  return (
    <header className="app-header">
      <img src={logoUrl} alt="Koral" className="app-header-logo" width={96} height={34} />
      <nav className="app-header-nav" aria-label="Student">
        <Link
          to="/"
          aria-current={path === '/' || path.startsWith('/classes/') ? 'page' : undefined}
        >
          Home
        </Link>
        <Link
          to="/progress"
          data-tour="progress"
          aria-current={
            path.startsWith('/progress') || path.startsWith('/study/') ? 'page' : undefined
          }
        >
          My progress
        </Link>
        <Link
          to="/settings"
          data-tour="account"
          aria-current={path === '/settings' ? 'page' : undefined}
        >
          Settings
        </Link>
        {isAdmin && <Link to="/admin">Admin</Link>}
      </nav>
      <div className="app-header-user">
        <span className="app-header-name">{profile.display_name}</span>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => void signOut()}
        >
          Sign out
        </button>
      </div>
    </header>
  )
}
