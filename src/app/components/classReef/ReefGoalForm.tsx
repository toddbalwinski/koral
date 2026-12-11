import type { ReefGoal } from '@/lib/classes'

/** The teacher's class goal: average stars, an optional date and reward. */
export function ReefGoalForm({
  goalDraft,
  onDraft,
  onSave,
  onCancel,
}: {
  goalDraft: ReefGoal
  onDraft: (draft: ReefGoal) => void
  onSave: (goal: ReefGoal) => void
  onCancel: () => void
}) {
  return (
    <form
      className="reef-goal-form"
      aria-label="Class reef goal"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(goalDraft)
      }}
    >
      <label>
        Average stars{' '}
        <input
          type="number"
          min={0.5}
          max={15}
          step={0.5}
          required
          value={goalDraft.stars ?? ''}
          onChange={(e) =>
            onDraft({
              ...goalDraft,
              stars: e.target.value ? Number(e.target.value) : null,
            })
          }
        />
      </label>
      <label>
        By{' '}
        <input
          type="date"
          value={goalDraft.by ?? ''}
          onChange={(e) => onDraft({ ...goalDraft, by: e.target.value || null })}
        />
      </label>
      <label>
        Reward{' '}
        <input
          maxLength={80}
          placeholder="e.g. Extra recess"
          value={goalDraft.reward ?? ''}
          onChange={(e) => onDraft({ ...goalDraft, reward: e.target.value || null })}
        />
      </label>
      <button type="submit" className="button button--primary button--small">
        Save goal
      </button>
      <button type="button" className="button button--ghost button--small" onClick={onCancel}>
        Cancel
      </button>
    </form>
  )
}
