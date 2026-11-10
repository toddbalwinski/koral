import { GameCover } from '@/app/components/GameCover'
import { GAME_TEMPLATE_LIST } from '@/games/templates'
import type { GameTemplateId } from '@/lib/types'

type TemplatePickerProps = {
  value: GameTemplateId
  onChange: (template: GameTemplateId) => void
  /** The questions include typed or pick-all ones, which only the Quiz game plays. */
  onlyQuiz?: boolean
}

/** The game types as cards: cover, name, one line on how it plays, and the question types it supports. */
export function TemplatePicker({ value, onChange, onlyQuiz = false }: TemplatePickerProps) {
  return (
    <fieldset className="field template-picker">
      <legend>Game</legend>
      <div className="template-cards">
        {GAME_TEMPLATE_LIST.map((t) => {
          const off = onlyQuiz && t.id !== 'quiz'
          return (
            <label
              key={t.id}
              className={`template-card${t.id === value ? ' template-card--on' : ''}${off ? ' template-card--off' : ''}`}
            >
              <input
                type="radio"
                name="template"
                value={t.id}
                checked={t.id === value}
                disabled={off}
                onChange={() => onChange(t.id)}
              />
              <GameCover template={t.id} className="template-card-cover" />
              <span className="template-card-name">{t.name}</span>
              <span className="template-card-text">{t.description}</span>
              <small>{off ? "Can't play typed or pick-all questions" : t.worksWith}</small>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
