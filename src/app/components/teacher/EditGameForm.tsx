import { useState } from 'react'
import type { FormEvent } from 'react'
import { GameSettingsFields } from '@/app/components/teacher/GameSettingsFields'
import { GAME_TEMPLATE_LIST } from '@/games/templates'
import { dateInputFromDueAt, dueAtFromDateInput } from '@/lib/dates'
import { DEFAULT_GAME_SETTINGS } from '@/lib/gameSettings'
import type { GameSettings } from '@/lib/gameSettings'
import { errorMessage } from '@/lib/errors'
import { gameSettings, updateGame } from '@/lib/games'
import type { GameInstance } from '@/lib/games'
import type { GameTemplateId } from '@/lib/types'

type EditGameFormProps = {
  game: GameInstance
  onSaved: () => void
  onCancel: () => void
}

/** Edits a game's name, type, due date, answer reveal, and settings. */
export function EditGameForm({ game, onSaved, onCancel }: EditGameFormProps) {
  const [title, setTitle] = useState(game.title)
  const [dueDate, setDueDate] = useState(dateInputFromDueAt(game.due_at))
  const [revealAnswers, setRevealAnswers] = useState(game.reveal_answers)
  const [template, setTemplate] = useState<GameTemplateId>(game.template)
  // Lives are stored off for other templates, so a game switched to Reef Runner
  // starts from the default rules.
  const [settings, setSettings] = useState<GameSettings>(() => {
    const stored = gameSettings(game)
    return game.template === 'reef-runner'
      ? stored
      : { ...stored, lives: DEFAULT_GAME_SETTINGS.lives, endless: DEFAULT_GAME_SETTINGS.endless }
  })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      // Keep the exact stored time if the teacher didn't change the day.
      const dueAt =
        dueDate === dateInputFromDueAt(game.due_at) ? game.due_at : dueAtFromDateInput(dueDate)
      await updateGame(game.id, { title: title.trim(), template, revealAnswers, settings, dueAt })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setPending(false)
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3>Edit game</h3>
      <label className="field">
        <span>Game name</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          autoFocus
        />
      </label>
      <label className="field">
        <span>Game type</span>
        <select value={template} onChange={(e) => setTemplate(e.target.value as GameTemplateId)}>
          {GAME_TEMPLATE_LIST.map((t) => (
            <option key={t.id} value={t.id}>
              {t.icon} {t.name}: {t.description}
            </option>
          ))}
        </select>
        <small>Changing the game type keeps the questions and earlier scores.</small>
      </label>
      <label className="field">
        <span>Due date (optional)</span>
        <div className="button-row">
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="field-date"
          />
          {dueDate && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setDueDate('')}
            >
              Clear
            </button>
          )}
        </div>
      </label>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={revealAnswers}
          onChange={(e) => setRevealAnswers(e.target.checked)}
        />
        <span>Show the right answer after a wrong one</span>
      </label>
      <GameSettingsFields template={template} settings={settings} onChange={setSettings} />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button
          type="submit"
          className="button button--primary"
          disabled={pending || !title.trim()}
        >
          {pending ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
