import { useState } from 'react'
import type { ClassStudent, Supports } from '@/lib/classes'

/** Edits one student's supports: extra time, read-aloud always on, fewer choices. */
export function SupportsEditor({
  student,
  onSave,
  onCancel,
}: {
  student: ClassStudent
  onSave: (supports: Supports) => Promise<void>
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(student.supports)
  const [saving, setSaving] = useState(false)
  return (
    <form
      className="supports-editor"
      aria-label={`Supports for ${student.displayName}`}
      onSubmit={(e) => {
        e.preventDefault()
        setSaving(true)
        void onSave(draft).finally(() => setSaving(false))
      }}
    >
      <label>
        Time limit{' '}
        <select
          value={draft.extraTime}
          onChange={(e) => setDraft({ ...draft, extraTime: Number(e.target.value) })}
        >
          <option value={1}>Standard</option>
          <option value={1.5}>1.5× time</option>
          <option value={2}>2× time</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={draft.readAloud}
          onChange={(e) => setDraft({ ...draft, readAloud: e.target.checked })}
        />{' '}
        Read questions aloud
      </label>
      <label>
        <input
          type="checkbox"
          checked={draft.fewerChoices}
          onChange={(e) => setDraft({ ...draft, fewerChoices: e.target.checked })}
        />{' '}
        Fewer choices (one wrong answer removed)
      </label>
      <span className="supports-editor-actions">
        <button type="submit" className="button button--primary button--small" disabled={saving}>
          Save
        </button>
        <button type="button" className="button button--ghost button--small" onClick={onCancel}>
          Cancel
        </button>
      </span>
    </form>
  )
}
