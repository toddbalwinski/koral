import { useId, useState } from 'react'
import { parseTags, SUBJECTS } from '@/lib/labels'
import type { Labels, Subject } from '@/lib/labels'

type SetLabelsFieldsProps = {
  value: Labels
  onChange: (labels: Labels) => void
}

/** A question set's subject and tags: teacher-only labels for finding sets later. */
export function SetLabelsFields({ value, onChange }: SetLabelsFieldsProps) {
  const id = useId()
  // What the teacher typed, so a trailing comma or space survives until the next tag.
  const [text, setText] = useState(() => value.tags.join(', '))
  return (
    <div className="builder-labels">
      <label className="field" htmlFor={`${id}-subject`}>
        <span>Subject</span>
        <select
          id={`${id}-subject`}
          value={value.subject ?? ''}
          onChange={(e) =>
            onChange({ ...value, subject: (e.target.value || null) as Subject | null })
          }
        >
          <option value="">No subject</option>
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field" htmlFor={`${id}-tags`}>
        <span>Tags (optional)</span>
        <input
          id={`${id}-tags`}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            onChange({ ...value, tags: parseTags(e.target.value) })
          }}
          onBlur={() => setText(value.tags.join(', '))}
          placeholder="e.g. fractions, unit 3"
          aria-describedby={`${id}-tags-help`}
        />
        <small id={`${id}-tags-help`}>Up to 5, separated by commas. Only you see them.</small>
      </label>
    </div>
  )
}
