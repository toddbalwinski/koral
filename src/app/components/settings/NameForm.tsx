import { useState } from 'react'
import { errorMessage } from '@/lib/errors'
import { cleanName } from '@/lib/names'
import { setMyName } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'

/** Changes your own name. */
export function NameForm({
  profile,
  onChanged,
}: {
  profile: Profile
  onChanged: (profile: Profile) => void
}) {
  const [name, setName] = useState(profile.display_name)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const clean = cleanName(name)
  return (
    <form
      className="settings-name"
      onSubmit={(e) => {
        e.preventDefault()
        if (!clean) return
        setPending(true)
        setMessage(null)
        setMyName(profile.id, clean)
          .then((next) => {
            onChanged(next)
            setName(next.display_name)
            setMessage({ ok: true, text: 'Saved.' })
          })
          .catch((err: unknown) => setMessage({ ok: false, text: errorMessage(err) }))
          .finally(() => setPending(false))
      }}
    >
      <label className="field">
        <span>Name</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </label>
      <button
        type="submit"
        className="button button--secondary"
        disabled={pending || !clean || clean === profile.display_name}
      >
        {pending ? 'Saving…' : 'Save name'}
      </button>
      {message && (
        <p className={message.ok ? 'success' : 'form-error'} role={message.ok ? 'status' : 'alert'}>
          {message.text}
        </p>
      )}
    </form>
  )
}
