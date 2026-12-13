import type { ReactNode } from 'react'
import { GameSettingsFields } from '@/app/components/teacher/GameSettingsFields'
import {
  FINISH_PERCENTS,
  GOAL_PERCENTS,
  PRESETS,
  detectPreset,
  presetSettings,
  settingsSummary,
} from '@/lib/gamePresets'
import type { GameSetup } from '@/lib/gamePresets'
import type { GameTemplateId } from '@/lib/types'

const FINISH_WORDS: Record<number, string> = {
  25: 'a quarter of the questions',
  50: 'half the questions',
  75: 'three quarters of the questions',
  100: 'all the questions',
}

type GameSetupFieldsProps = {
  template: GameTemplateId
  value: GameSetup
  onChange: (value: GameSetup) => void
  /** For the summary sentence. */
  dueAt: string | null
  /** Shown first under "More options" (opening and closing days, tries). */
  moreOptions?: ReactNode
}

/**
 * Difficulty preset, goal, a collapsed "More options" section, and a plain-English summary
 * (context/game-design.md §8-§10). Teachers pick a feeling; changing a knob shows "Custom".
 */
export function GameSetupFields({
  template,
  value,
  onChange,
  dueAt,
  moreOptions,
}: GameSetupFieldsProps) {
  const set = (patch: Partial<GameSetup>) => onChange({ ...value, ...patch })
  const current = detectPreset(value.settings, template)
  const reefRunner = template === 'reef-runner'
  const livesOn = reefRunner && value.settings.lives !== null

  return (
    <>
      <fieldset className="field">
        <legend>Difficulty{current === 'custom' && <span className="pill">Custom</span>}</legend>
        <div className="preset-buttons">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`preset-button${p.id === current ? ' preset-button--on' : ''}`}
              aria-pressed={p.id === current}
              onClick={() => set({ settings: presetSettings(p.id, template, value.settings) })}
            >
              <strong>{p.name}</strong>
              <span>{p.description}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <label className="field">
        <span>Goal</span>
        <select
          value={value.goal.percent ?? 'finish'}
          onChange={(e) =>
            set({
              goal: {
                ...value.goal,
                percent: e.target.value === 'finish' ? null : Number(e.target.value),
              },
            })
          }
        >
          <option value="finish">Finish the game</option>
          {GOAL_PERCENTS.map((p) => (
            <option key={p} value={p}>
              Get at least {p}% correct
            </option>
          ))}
        </select>
        <small>Results show which students met it.</small>
      </label>
      {value.goal.percent === null && livesOn && (
        <label className="field">
          <span>Counts as finished if they run out of lives after</span>
          <select
            value={value.goal.finishPercent}
            onChange={(e) =>
              set({ goal: { ...value.goal, finishPercent: Number(e.target.value) } })
            }
          >
            {FINISH_PERCENTS.map((p) => (
              <option key={p} value={p}>
                {FINISH_WORDS[p]}
              </option>
            ))}
          </select>
        </label>
      )}

      <details className="more-options">
        <summary>More options</summary>
        {moreOptions}
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={value.revealAnswers}
            onChange={(e) => set({ revealAnswers: e.target.checked })}
          />
          <span>Show the right answer after a wrong one</span>
        </label>
        <GameSettingsFields
          template={template}
          settings={value.settings}
          onChange={(settings) => set({ settings })}
        />
        {reefRunner && value.settings.endless && (
          <label className="field">
            <span>Right answers for 3 stars</span>
            <select
              value={value.endlessStarRounds}
              onChange={(e) => set({ endlessStarRounds: Number(e.target.value) })}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? 'Once through the questions' : `${n} times through the questions`}
                </option>
              ))}
            </select>
            <small>
              Endless games keep going, so stars count right answers instead of percent.
            </small>
          </label>
        )}
      </details>

      <p className="game-summary" data-testid="game-summary" aria-live="polite">
        {settingsSummary(value.settings, value.goal, dueAt, template)}
      </p>
    </>
  )
}
