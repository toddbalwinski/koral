import { useState } from 'react'
import logoUrl from '@/app/assets/koral-logo.svg'
import { Link } from '@/app/components/Link'
import { OceanBackground } from '@/app/components/OceanBackground'
import '@/app/pages/SignInPage.css'
import { errorMessage } from '@/lib/errors'
import { setMyRole } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'
import type { UserRole } from '@/lib/types'

const ROLES: { role: UserRole; label: string; hint: string }[] = [
  { role: 'teacher', label: "I'm a teacher", hint: 'Make classes and games' },
  { role: 'student', label: "I'm a student", hint: 'Join a class and play' },
]

export function RoleChoicePage({
  onChosen,
  isAdmin = false,
}: {
  onChosen: (profile: Profile) => void
  isAdmin?: boolean
}) {
  const [pending, setPending] = useState<UserRole | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Teachers need an invite code from another teacher (students don't).
  const [askingCode, setAskingCode] = useState(false)
  const [code, setCode] = useState('')

  async function choose(role: UserRole, inviteCode?: string) {
    setPending(role)
    setError(null)
    try {
      onChosen(await setMyRole(role, inviteCode))
    } catch (err) {
      setError(errorMessage(err))
      setPending(null)
    }
  }

  if (askingCode) {
    return (
      <main className="sign-in">
        <OceanBackground />
        <section className="sign-in-card">
          <h1 className="sign-in-logo">
            <img src={logoUrl} alt="Koral" width={1156} height={410} />
          </h1>
          <p className="sign-in-tagline">Your teacher invite code</p>
          <p className="sign-in-subtitle">
            Teacher accounts need a code from a teacher who already uses Koral. Ask them to make one
            under Settings, Invite a teacher.
          </p>
          <form
            className="invite-form"
            onSubmit={(e) => {
              e.preventDefault()
              void choose('teacher', code)
            }}
          >
            <label className="field">
              <span>Invite code</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={20}
                required
                autoFocus
              />
            </label>
            <div className="button-row">
              <button
                type="button"
                className="button button--ghost"
                onClick={() => {
                  setAskingCode(false)
                  setError(null)
                }}
                disabled={pending !== null}
              >
                Back
              </button>
              <button
                type="submit"
                className="button button--primary"
                disabled={pending !== null || !code.trim()}
              >
                {pending ? 'Checking…' : 'Continue as a teacher'}
              </button>
            </div>
          </form>
          {error && (
            <p className="sign-in-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>
    )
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
          {ROLES.map(({ role, label, hint }) => (
            <button
              key={role}
              type="button"
              className="role-option"
              onClick={() => (role === 'teacher' ? setAskingCode(true) : void choose(role))}
              disabled={pending !== null}
            >
              <span className="role-option-label">{pending === role ? 'Saving…' : label}</span>
              <span className="role-option-hint">{hint}</span>
            </button>
          ))}
        </div>
        {isAdmin && (
          <p className="sign-in-subtitle">
            You're a Koral admin: <Link to="/admin">open the admin page</Link> instead, and pick a
            side there.
          </p>
        )}
        {error && (
          <p className="sign-in-error" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  )
}
