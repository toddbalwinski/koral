import { useState } from 'react'
import type { FormEvent } from 'react'
import { createClass } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { GRADE_LEVELS } from '@/lib/types'
import type { GradeLevel } from '@/lib/types'

type NewClassFormProps = {
  onCreated: (created: ClassRow) => void
  onCancel?: () => void
}

export function NewClassForm({ onCreated, onCancel }: NewClassFormProps) {
  const [name, setName] = useState('')
  const [grade, setGrade] = useState<GradeLevel>(3)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      onCreated(await createClass({ name: name.trim(), gradeLevel: grade }))
    } catch (err) {
      setError(errorMessage(err))
      setPending(false)
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Class name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Room 12 Math"
          maxLength={80}
          required
          autoFocus
        />
      </label>
      <label className="field">
        <span>Grade</span>
        <select value={grade} onChange={(e) => setGrade(Number(e.target.value) as GradeLevel)}>
          {GRADE_LEVELS.map((g) => (
            <option key={g} value={g}>
              Grade {g}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button type="submit" className="button button--primary" disabled={pending || !name.trim()}>
          {pending ? 'Creating…' : 'Create class'}
        </button>
        {onCancel && (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
