import logoUrl from '@/app/assets/koral-logo.svg'
import { Link } from '@/app/components/Link'
import { useState } from 'react'
import { usePath } from '@/app/router'
import { applyDisplay, readDisplay } from '@/lib/display'
import type { DisplayPrefs } from '@/lib/display'
import { signOut } from '@/lib/auth'
import type { Profile } from '@/lib/profiles'

/** The student's plain top bar: wordmark, Home and My progress, who is signed in, and sign out. */
export function AppHeader({ profile }: { profile: Profile }) {
  const path = usePath()
  const [display, setDisplay] = useState(readDisplay)
  function change(next: Partial<DisplayPrefs>) {
    const prefs = { ...display, ...next }
    setDisplay(prefs)
    applyDisplay(prefs, { save: true })
  }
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
        <details className="reading-menu">
          <summary className="button button--ghost button--small">Reading</summary>
          <div className="reading-menu-panel">
            <label className="switch-field">
              <input
                type="checkbox"
                role="switch"
                checked={display.easyFont}
                onChange={(e) => change({ easyFont: e.target.checked })}
              />
              <span>
                Easy-to-read letters
                <small>Wider, clearer letters.</small>
              </span>
            </label>
            <label className="switch-field">
              <input
                type="checkbox"
                role="switch"
                checked={display.highContrast}
                onChange={(e) => change({ highContrast: e.target.checked })}
              />
              <span>
                Strong colours
                <small>Darker text and lines.</small>
              </span>
            </label>
          </div>
        </details>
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
