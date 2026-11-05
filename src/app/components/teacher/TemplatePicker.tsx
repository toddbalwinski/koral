import { GAME_TEMPLATE_LIST } from '@/games/templates'
import type { GameTemplateId } from '@/lib/types'

type TemplatePickerProps = {
  value: GameTemplateId
  onChange: (template: GameTemplateId) => void
}

/** The game types as cards: icon, name, one line on how it plays, and the question types it supports. */
export function TemplatePicker({ value, onChange }: TemplatePickerProps) {
  return (
    <fieldset className="field template-picker">
      <legend>Game</legend>
      <div className="template-cards">
        {GAME_TEMPLATE_LIST.map((t) => (
          <label
            key={t.id}
            className={`template-card${t.id === value ? ' template-card--on' : ''}`}
          >
            <input
              type="radio"
              name="template"
              value={t.id}
              checked={t.id === value}
              onChange={() => onChange(t.id)}
            />
            <span className="template-card-icon" aria-hidden="true">
              {t.icon}
            </span>
            <span className="template-card-name">{t.name}</span>
            <span className="template-card-text">{t.description}</span>
            <small>{t.worksWith}</small>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
