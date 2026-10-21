import { useState } from 'react'
import type { FormEvent } from 'react'
import { GameSettingsFields } from '@/app/components/teacher/GameSettingsFields'
import { dateInputFromDueAt, dueAtFromDateInput } from '@/lib/dates'
import type { GameSettings } from '@/lib/gameSettings'
import { errorMessage } from '@/lib/errors'
import { updateGame } from '@/lib/games'
import type { GameInstance } from '@/lib/games'

type EditGameFormProps = {
  game: GameInstance
  onSaved: () => void
  onCancel: () => void
}

/** Edits a game's name, due date, and answer reveal. */
export function EditGameForm({ game, onSaved, onCancel }: EditGameFormProps) {
  const [title, setTitle] = useState(game.title)
  const [dueDate, setDueDate] = useState(dateInputFromDueAt(game.due_at))
  const [revealAnswers, setRevealAnswers] = useState(game.reveal_answers)
  const [settings, setSettings] = useState<GameSettings>({
    shuffleQuestions: game.shuffle_questions,
    shuffleChoices: game.shuffle_choices,
    speedBonus: game.speed_bonus,
    timeLimitSeconds: game.time_limit_seconds,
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
      await updateGame(game.id, { title: title.trim(), revealAnswers, ...settings, dueAt })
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
      <GameSettingsFields settings={settings} onChange={setSettings} />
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
