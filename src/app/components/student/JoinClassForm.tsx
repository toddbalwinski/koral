import { useState } from 'react'
import type { FormEvent } from 'react'
import { joinClass } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'

/** Joins a class by the code the teacher gave. */
export function JoinClassForm({
  first,
  onJoined,
}: {
  first: boolean
  onJoined: (className: string, classId: string) => void
}) {
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      const joined = await joinClass(code)
      setCode('')
      onJoined(joined.name, joined.id)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="panel-tonal join-form" onSubmit={handleSubmit} data-tour="join">
      <h2 className="section-title" id="join-title">
        {first ? 'Join your class' : 'Join another class'}
      </h2>
      <label className="field">
        <span>Class code from your teacher</span>
        <input
          value={code}
          // Codes are letters and digits; a space or dash typed from the board isn't part of one.
          onChange={(e) =>
            setCode(
              e.target.value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, '')
                .slice(0, 6),
            )
          }
          placeholder="ABC123"
          maxLength={12}
          autoComplete="off"
          spellCheck={false}
          className="join-form-input"
        />
      </label>
      <button
        type="submit"
        className="button button--primary"
        disabled={pending || code.trim().length < 6}
      >
        {pending ? 'Joining…' : 'Join class'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

/** The teacher flagged the student's name: it's hidden from classmates until they choose another. */
