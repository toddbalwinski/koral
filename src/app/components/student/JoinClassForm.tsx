import { useState } from 'react'
import type { FormEvent } from 'react'
import { joinClass } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'

/** Joins a class by the code the teacher gave, and says how it went right by the form. */
export function JoinClassForm({
  first,
  isMember,
  onJoined,
}: {
  first: boolean
  /** Whether the student is already in this class (the code still works then). */
  isMember: (classId: string) => boolean
  onJoined: (className: string, classId: string) => void
}) {
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [joined, setJoined] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setJoined(null)
    try {
      const klass = await joinClass(code)
      setCode('')
      if (isMember(klass.id)) {
        setJoined(`You're already in ${klass.name}.`)
      } else {
        setJoined(`You joined ${klass.name}!`)
        onJoined(klass.name, klass.id)
      }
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
          onChange={(e) => {
            setCode(
              e.target.value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, '')
                .slice(0, 6),
            )
            setError(null)
            setJoined(null)
          }}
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
      {joined && (
        <p className="success" role="status">
          {joined}
        </p>
      )}
    </form>
  )
}

/** The teacher flagged the student's name: it's hidden from classmates until they choose another. */
