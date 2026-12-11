import { useState } from 'react'
import { errorMessage } from '@/lib/errors'
import { cleanName } from '@/lib/names'
import { setMyName } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'

/** Shown when the teacher flagged the student's name: choose a new one. */
export function NewNameCard({
  profile,
  onChanged,
}: {
  profile: Profile
  onChanged: (profile: Profile) => void
}) {
  const [name, setName] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const clean = cleanName(name)
  return (
    <form
      className="panel-tonal join-form"
      aria-labelledby="new-name-title"
      onSubmit={(e) => {
        e.preventDefault()
        if (!clean) return
        setPending(true)
        setError(null)
        setMyName(profile.id, clean)
          .then(onChanged)
          .catch((err: unknown) => setError(errorMessage(err)))
          .finally(() => setPending(false))
      }}
    >
      <h2 className="section-title" id="new-name-title">
        Choose a new name
      </h2>
      <p className="muted">
        Your teacher asked you to pick a different name. Until you do, classmates see "A classmate".
      </p>
      <label className="field">
        <span>Your name</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="submit" className="button button--primary" disabled={pending || !clean}>
        {pending ? 'Saving…' : 'Save my name'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
