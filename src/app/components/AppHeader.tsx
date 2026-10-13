import logoUrl from '@/app/assets/koral-logo.svg'
import { signOut } from '@/lib/auth'
import type { Profile } from '@/lib/profiles'

export function AppHeader({ profile }: { profile: Profile }) {
  const firstName = profile.display_name.split(' ')[0] || 'there'

  return (
    <header className="app-header">
      <img src={logoUrl} alt="Koral" className="app-header-logo" width={113} height={40} />
      <div className="app-header-user">
        <span>Hi, {firstName}!</span>
        <span className="pill">{profile.role === 'teacher' ? 'Teacher' : 'Student'}</span>
        <button type="button" className="button button--ghost" onClick={() => void signOut()}>
          Sign out
        </button>
      </div>
    </header>
  )
}
