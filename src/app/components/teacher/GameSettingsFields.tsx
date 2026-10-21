import { GameRulesFields } from '@/app/components/teacher/GameRulesFields'
import type { GameSettings } from '@/lib/gameSettings'
import type { GameTemplateId } from '@/lib/types'

const TIME_LIMITS = [10, 15, 20, 30, 60]

type GameSettingsFieldsProps = {
  template: GameTemplateId
  settings: GameSettings
  onChange: (settings: GameSettings) => void
}

/**
 * Shuffle, speed bonus, and timer settings, shared by the new and edit game forms.
 * Reef Runner swaps the timer (its gates set the pace) for lives and endless mode.
 */
export function GameSettingsFields({ template, settings, onChange }: GameSettingsFieldsProps) {
  const set = (patch: Partial<GameSettings>) => onChange({ ...settings, ...patch })
  const reefRunner = template === 'reef-runner'
  return (
    <>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={settings.shuffleQuestions}
          onChange={(e) => set({ shuffleQuestions: e.target.checked })}
        />
        <span>Shuffle the order of questions</span>
      </label>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={settings.shuffleChoices}
          onChange={(e) => set({ shuffleChoices: e.target.checked })}
        />
        <span>Shuffle the answer choices</span>
      </label>
      {reefRunner ? (
        <GameRulesFields settings={settings} onChange={onChange} />
      ) : (
        <label className="field">
          <span>Time per question</span>
          <select
            value={settings.timeLimitSeconds ?? ''}
            onChange={(e) =>
              set({ timeLimitSeconds: e.target.value === '' ? null : Number(e.target.value) })
            }
          >
            <option value="">No timer</option>
            {TIME_LIMITS.map((s) => (
              <option key={s} value={s}>
                {s} seconds
              </option>
            ))}
          </select>
          <small>If time runs out, the question counts as wrong.</small>
        </label>
      )}
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={settings.speedBonus}
          onChange={(e) => set({ speedBonus: e.target.checked })}
        />
        <span>Speed bonus: faster correct answers earn more points (up to 1000)</span>
      </label>
    </>
  )
}
