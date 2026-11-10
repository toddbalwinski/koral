import logoUrl from '@/app/assets/koral-logo.svg'
import { signOut } from '@/lib/auth'
import type { Profile } from '@/lib/profiles'

/** The student's plain top bar: wordmark, who is signed in, and sign out. */
export function AppHeader({ profile }: { profile: Profile }) {
  return (
    <header className="app-header">
      <img src={logoUrl} alt="Koral" className="app-header-logo" width={96} height={34} />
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
