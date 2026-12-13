import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAsync } from '@/app/hooks/useAsync'
import { listClasses } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { goalFromGame } from '@/lib/gamePresets'
import { createClassGame, gameSettings } from '@/lib/games'
import type { GameInstance } from '@/lib/games'

type DuplicateGameFormProps = {
  game: GameInstance
  onCopied: () => void
  onCancel: () => void
}

/** Copies a game (same questions and settings) into one of the teacher's classes. */
export function DuplicateGameForm({ game, onCopied, onCancel }: DuplicateGameFormProps) {
  const classes = useAsync(listClasses, [])
  const [classId, setClassId] = useState(game.class_id)
  const [title, setTitle] = useState(`${game.title} (copy)`)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const message = error ?? (classes.error ? errorMessage(classes.error) : null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await createClassGame({
        classId,
        contentId: game.content_id,
        title: title.trim(),
        template: game.template,
        revealAnswers: game.reveal_answers,
        settings: gameSettings(game),
        goal: goalFromGame(game),
        endlessStarRounds: game.endless_star_rounds,
        dueAt: null,
        // A folder belongs to one class, so a copy in another class starts in none.
        folderId: classId === game.class_id ? game.folder_id : null,
      })
      onCopied()
    } catch (err) {
      setError(errorMessage(err))
      setPending(false)
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3>Duplicate {game.title}</h3>
      <label className="field">
        <span>Copy into class</span>
        <select value={classId} onChange={(e) => setClassId(e.target.value)}>
          {(classes.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <small>
          The copy shares its questions with the original, so editing them changes both.
        </small>
      </label>
      <label className="field">
        <span>Game name</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
      </label>
      {message && (
        <p className="form-error" role="alert">
          {message}
        </p>
      )}
      <div className="button-row">
        <button
          type="submit"
          className="button button--primary"
          disabled={pending || !title.trim() || classes.loading}
        >
          {pending ? 'Copying…' : 'Duplicate'}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
