import { earliestDay } from '@/lib/dates'
import { MAX_TRIES } from '@/lib/playLimits'
import type { PlayLimitsDraft } from '@/lib/playLimits'

/** When students may play and how many times. Practice of missed questions is never limited. */
export function PlayLimitsFields({
  value,
  saved,
  onChange,
}: {
  value: PlayLimitsDraft
  /** The game's limits before editing: an earlier closing day it already has stays pickable. */
  saved?: PlayLimitsDraft
  onChange: (next: PlayLimitsDraft) => void
}) {
  return (
    <fieldset className="field">
      <legend>When students can play</legend>
      <div className="button-row">
        <label className="field">
          <span>Opens</span>
          <input
            type="date"
            className="field-date"
            value={value.opens}
            onChange={(e) => onChange({ ...value, opens: e.target.value })}
          />
        </label>
        <label className="field">
          <span>Closes</span>
          <input
            type="date"
            className="field-date"
            value={value.closes}
            min={earliestDay(saved?.closes)}
            onChange={(e) => onChange({ ...value, closes: e.target.value })}
          />
        </label>
        <label className="field">
          <span>Tries</span>
          <input
            type="number"
            min={1}
            max={MAX_TRIES}
            step={1}
            placeholder="Any"
            value={value.tries}
            onChange={(e) => onChange({ ...value, tries: e.target.value })}
          />
        </label>
      </div>
      <small>
        Leave blank for no limit. Closed games can't be started after that day; practicing missed
        questions is always allowed.
      </small>
    </fieldset>
  )
}
