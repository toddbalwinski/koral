import { DEFAULT_GAME_SETTINGS } from '@/lib/gameSettings'
import type { GameSettings } from '@/lib/gameSettings'

type GameRulesFieldsProps = {
  settings: GameSettings
  onChange: (settings: GameSettings) => void
}

/** Lives and what happens after the last question. Shown for Reef Runner games. */
export function GameRulesFields({ settings, onChange }: GameRulesFieldsProps) {
  const { lives, endless } = settings

  return (
    <>
      <label className="field">
        <span>Lives</span>
        <select
          value={lives ?? 'off'}
          onChange={(e) =>
            onChange({
              ...settings,
              lives: e.target.value === 'off' ? null : Number(e.target.value),
            })
          }
        >
          {/* An endless game needs lives, or it could never end. */}
          <option value="off" disabled={endless}>
            Off: a wrong answer never ends the game
          </option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? 'life' : 'lives'}
            </option>
          ))}
        </select>
        <small>Each wrong answer uses a life. The game ends when they run out.</small>
      </label>
      <label className="field">
        <span>After the last question</span>
        <select
          value={endless ? 'endless' : 'complete'}
          onChange={(e) => {
            const nowEndless = e.target.value === 'endless'
            onChange({
              ...settings,
              lives: nowEndless && lives === null ? DEFAULT_GAME_SETTINGS.lives : lives,
              endless: nowEndless,
            })
          }}
        >
          <option value="complete">Show "Level complete!"</option>
          <option value="endless">Keep going: repeat the questions until lives run out</option>
        </select>
      </label>
    </>
  )
}
