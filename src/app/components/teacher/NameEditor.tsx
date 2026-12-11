import { useState } from 'react'
import type { ClassStudent } from '@/lib/classes'
import { cleanName } from '@/lib/names'

/** A new name for one student; once a teacher sets it, the student can't change it. */
export function NameEditor({
  student,
  onSave,
  onCancel,
}: {
  student: ClassStudent
  onSave: (name: string) => Promise<void>
  onCancel: () => void
}) {
  const [name, setName] = useState(student.displayName)
  const [saving, setSaving] = useState(false)
  const clean = cleanName(name)
  return (
    <form
      className="supports-editor"
      aria-label={`New name for ${student.displayName}`}
      onSubmit={(e) => {
        e.preventDefault()
        if (!clean) return
        setSaving(true)
        void onSave(clean).finally(() => setSaving(false))
      }}
    >
      <label>
        Name{' '}
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <small className="muted">
        Classmates see the first name and an initial. The student can&apos;t change a name you set.
      </small>
      <span className="supports-editor-actions">
        <button
          type="submit"
          className="button button--primary button--small"
          disabled={saving || !clean}
        >
          Save name
        </button>
        <button type="button" className="button button--ghost button--small" onClick={onCancel}>
          Cancel
        </button>
      </span>
    </form>
  )
}
