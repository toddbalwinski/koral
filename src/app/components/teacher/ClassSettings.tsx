import { useState } from 'react'
import { SettingsSection } from '@/app/components/settings/SettingsSection'
import { updateClass } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { GRADE_LEVELS } from '@/lib/types'
import type { GradeLevel } from '@/lib/types'

/** The class's Settings tab: its name and grade, and what students see. */
export function ClassSettings({
  classRow,
  onChanged,
  leaderboard,
  rewards,
  reef,
  onLeaderboard,
  onRewards,
  onReef,
}: {
  classRow: ClassRow
  /** The name or grade was saved. */
  onChanged: () => void
  leaderboard: boolean
  rewards: boolean
  reef: boolean
  onLeaderboard: (on: boolean) => Promise<void>
  onRewards: (on: boolean) => Promise<void>
  onReef: (on: boolean) => Promise<void>
}) {
  return (
    <div className="panel settings">
      <SettingsSection title="Class" note="Students see the name on their home page.">
        <ClassNameForm classRow={classRow} onChanged={onChanged} />
      </SettingsSection>
      <SettingsSection
        title="What students see"
        note="Changes show the next time they load a page."
      >
        <Switch
          label="Top-scores leaderboard"
          note="Students see first names and last initials only."
          on={leaderboard}
          onToggle={onLeaderboard}
        />
        <Switch
          label="Coins and the shop"
          note="Students earn coins for first-time right answers and spend them on looks for the games."
          on={rewards}
          onToggle={onRewards}
        />
        <Switch
          label="Class reef"
          note="A reef the whole class shares: class stars unlock things, students spend coins to add them."
          on={reef}
          onToggle={onReef}
        />
      </SettingsSection>
    </div>
  )
}

function Switch({
  label,
  note,
  on,
  onToggle,
}: {
  label: string
  note: string
  on: boolean
  onToggle: (on: boolean) => Promise<void>
}) {
  return (
    <label className="switch-field">
      <input
        type="checkbox"
        role="switch"
        checked={on}
        onChange={(e) => void onToggle(e.target.checked)}
      />
      <span>
        {label}
        <small> {note}</small>
      </span>
    </label>
  )
}

function ClassNameForm({ classRow, onChanged }: { classRow: ClassRow; onChanged: () => void }) {
  const [name, setName] = useState(classRow.name)
  const [grade, setGrade] = useState(classRow.grade_level as GradeLevel)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const same = name.trim() === classRow.name && grade === classRow.grade_level
  return (
    <form
      className="settings-name"
      onSubmit={(e) => {
        e.preventDefault()
        setPending(true)
        setMessage(null)
        updateClass(classRow.id, { name: name.trim(), gradeLevel: grade })
          .then(() => {
            setMessage({ ok: true, text: 'Saved.' })
            onChanged()
          })
          .catch((err: unknown) => setMessage({ ok: false, text: errorMessage(err) }))
          .finally(() => setPending(false))
      }}
    >
      <label className="field">
        <span>Class name</span>
        <input value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field settings-grade">
        <span>Grade</span>
        <select value={grade} onChange={(e) => setGrade(Number(e.target.value) as GradeLevel)}>
          {GRADE_LEVELS.map((g) => (
            <option key={g} value={g}>
              Grade {g}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        className="button button--secondary"
        disabled={pending || same || !name.trim()}
      >
        {pending ? 'Saving…' : 'Save'}
      </button>
      {message && (
        <p className={message.ok ? 'success' : 'form-error'} role={message.ok ? 'status' : 'alert'}>
          {message.text}
        </p>
      )}
    </form>
  )
}
