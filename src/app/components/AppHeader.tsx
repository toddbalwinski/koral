import logoUrl from '@/app/assets/koral-logo.svg'
import { Link } from '@/app/components/Link'
import { usePath } from '@/app/router'
import { signOut } from '@/lib/auth'
import type { Profile } from '@/lib/profiles'

/** The student's plain top bar: wordmark, Home and My progress, who is signed in, and sign out. */
export function AppHeader({ profile }: { profile: Profile }) {
  const path = usePath()
  return (
    <header className="app-header">
      <img src={logoUrl} alt="Koral" className="app-header-logo" width={96} height={34} />
      <nav className="app-header-nav" aria-label="Student">
        <Link to="/" aria-current={path === '/' ? 'page' : undefined}>
          Home
        </Link>
        <Link
          to="/progress"
          aria-current={path === '/progress' || path.startsWith('/study/') ? 'page' : undefined}
        >
          My progress
        </Link>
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
