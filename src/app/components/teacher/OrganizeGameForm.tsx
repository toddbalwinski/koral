import { useState } from 'react'
import type { FormEvent } from 'react'
import { FolderField } from '@/app/components/teacher/FolderField'
import { errorMessage } from '@/lib/errors'
import type { GameFolder } from '@/lib/folders'
import { organizeGame } from '@/lib/games'
import type { ClassGame } from '@/lib/games'

/** A game's name and folder, without opening all its settings. */
export function OrganizeGameForm({
  game,
  folders,
  onFoldersChanged,
  onSaved,
  onCancel,
}: {
  game: ClassGame
  folders: readonly GameFolder[]
  onFoldersChanged: () => void
  onSaved: () => void
  onCancel: () => void
}) {
  const [title, setTitle] = useState(game.title)
  const [folderId, setFolderId] = useState(game.folder_id)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await organizeGame(game.id, { title: title.trim(), folderId })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setPending(false)
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} aria-label="Name and folder">
      <h3>Name and folder: {game.title}</h3>
      <div className="field-pair">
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
        <FolderField
          classId={game.class_id}
          folders={folders}
          value={folderId}
          onChange={setFolderId}
          onCreated={onFoldersChanged}
        />
      </div>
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
