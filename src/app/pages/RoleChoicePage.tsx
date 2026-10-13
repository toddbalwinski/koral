import { useState } from 'react'
import logoUrl from '@/app/assets/koral-logo.svg'
import { OceanBackground } from '@/app/components/OceanBackground'
import '@/app/pages/SignInPage.css'
import { errorMessage } from '@/lib/errors'
import { setMyRole } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'
import type { UserRole } from '@/lib/types'

const ROLES: { role: UserRole; icon: string; label: string; hint: string }[] = [
  { role: 'teacher', icon: '🍎', label: "I'm a teacher", hint: 'Make classes and games' },
  { role: 'student', icon: '🎒', label: "I'm a student", hint: 'Join a class and play' },
]

export function RoleChoicePage({ onChosen }: { onChosen: (profile: Profile) => void }) {
  const [pending, setPending] = useState<UserRole | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function choose(role: UserRole) {
    setPending(role)
    setError(null)
    try {
      onChosen(await setMyRole(role))
    } catch (err) {
      setError(errorMessage(err))
      setPending(null)
    }
  }

  return (
    <main className="sign-in">
      <OceanBackground />
      <section className="sign-in-card">
        <h1 className="sign-in-logo">
          <img src={logoUrl} alt="Koral" width={1156} height={410} />
        </h1>
        <p className="sign-in-tagline">Welcome! Who are you?</p>
        <p className="sign-in-subtitle">Pick one. You can't change this later.</p>
        <div className="role-options">
          {ROLES.map(({ role, icon, label, hint }) => (
            <button
              key={role}
              type="button"
              className="role-option"
              onClick={() => void choose(role)}
              disabled={pending !== null}
            >
              <span className="role-option-icon" aria-hidden="true">
                {icon}
              </span>
              <span className="role-option-label">{pending === role ? 'Saving…' : label}</span>
              <span className="role-option-hint">{hint}</span>
            </button>
          ))}
        </div>
        {error && (
          <p className="sign-in-error" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  )
}
