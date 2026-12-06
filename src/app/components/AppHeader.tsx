import logoUrl from '@/app/assets/koral-logo.svg'
import { Link } from '@/app/components/Link'
import { useState } from 'react'
import { usePath } from '@/app/router'
import { applyDisplay, preloadReadingFonts, readDisplay } from '@/lib/display'
import type { DisplayPrefs, ReadingFont } from '@/lib/display'
import { signOut } from '@/lib/auth'
import type { Profile } from '@/lib/profiles'

const READING_FONTS: { value: ReadingFont; label: string; hint: string }[] = [
  { value: 'standard', label: 'Standard', hint: 'The usual letters.' },
  { value: 'easy', label: 'Easy to read', hint: 'Wider, clearer letters.' },
  { value: 'dyslexic', label: 'OpenDyslexic', hint: 'Heavy bottoms keep letters from flipping.' },
]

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
          data-tour="progress"
          aria-current={path === '/progress' || path.startsWith('/study/') ? 'page' : undefined}
        >
          My progress
        </Link>
      </nav>
      <div className="app-header-user">
        <details
          className="reading-menu"
          data-tour="reading"
          onToggle={(e) => e.currentTarget.open && preloadReadingFonts()}
        >
          <summary className="button button--ghost button--small">Reading</summary>
          <div className="reading-menu-panel">
            <fieldset className="reading-fonts">
              <legend>Letters</legend>
              {READING_FONTS.map((option) => (
                <label key={option.value} className={`reading-font reading-font--${option.value}`}>
                  <input
                    type="radio"
                    name="reading-font"
                    value={option.value}
                    checked={display.font === option.value}
                    onChange={() => change({ font: option.value })}
                  />
                  <span>
                    {option.label}
                    <small>{option.hint}</small>
                  </span>
                </label>
              ))}
            </fieldset>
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
