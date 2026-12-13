import { useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '@/lib/errors'
import { createFolder, deleteFolder, MAX_FOLDER_NAME, renameFolder } from '@/lib/folders'
import type { GameFolder } from '@/lib/folders'
import { GAME_SORTS, gamesInView } from '@/lib/gameShelf'
import type { GameSort, ShelfView } from '@/lib/gameShelf'
import type { ClassGame } from '@/lib/games'

const sameView = (a: ShelfView, b: ShelfView) =>
  typeof a === 'object' && typeof b === 'object' ? a.folder === b.folder : a === b

/** Above the game list: the folders and the archive as chips, the sort, and changing the open folder. */
export function GameShelfBar({
  classId,
  games,
  folders,
  view,
  onView,
  sort,
  onSort,
  onFoldersChanged,
  onGamesChanged,
}: {
  classId: string
  games: readonly ClassGame[]
  folders: readonly GameFolder[]
  view: ShelfView
  onView: (view: ShelfView) => void
  sort: GameSort
  onSort: (sort: GameSort) => void
  onFoldersChanged: () => void
  /** Deleting a folder takes its games out of it. */
  onGamesChanged: () => void
}) {
  /** The open name form: a new folder, or renaming the open one. */
  const [naming, setNaming] = useState<'new' | 'rename' | null>(null)
  const [name, setName] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const open = typeof view === 'object' ? folders.find((f) => f.id === view.folder) : undefined

  const chips: { view: ShelfView; label: string }[] = [
    { view: 'all', label: 'All games' },
    ...folders.map((f) => ({ view: { folder: f.id }, label: f.name })),
    ...(folders.length > 0 ? [{ view: 'loose' as const, label: 'No folder' }] : []),
    { view: 'archived', label: 'Archived' },
  ]

  async function run(change: () => Promise<void>) {
    setPending(true)
    setError(null)
    try {
      await change()
      setNaming(null)
      onFoldersChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  function handleName(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    void run(async () => {
      if (naming === 'rename' && open) await renameFolder(open.id, name)
      else onView({ folder: (await createFolder(classId, name)).id })
    })
  }

  function handleDelete(folder: GameFolder) {
    if (!window.confirm(`Delete the folder "${folder.name}"? Its games stay, in no folder.`)) return
    void run(async () => {
      await deleteFolder(folder.id)
      onView('all')
      onGamesChanged()
    })
  }

  return (
    <div className="shelf">
      <div className="shelf-bar">
        <div className="shelf-chips" role="group" aria-label="Folders">
          {chips.map((chip) => (
            <button
              key={typeof chip.view === 'object' ? chip.view.folder : chip.view}
              type="button"
              className="chip"
              aria-pressed={sameView(chip.view, view)}
              onClick={() => {
                setNaming(null)
                setError(null)
                onView(chip.view)
              }}
            >
              {chip.label} <span className="num">{gamesInView(games, chip.view).length}</span>
            </button>
          ))}
          <button
            type="button"
            className="chip chip--add"
            onClick={() => {
              setName('')
              setNaming('new')
            }}
          >
            + New folder
          </button>
        </div>
        <label className="shelf-sort">
          <span>Sort</span>
          <select value={sort} onChange={(e) => onSort(e.target.value as GameSort)}>
            {GAME_SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {naming ? (
        <form className="shelf-name" onSubmit={handleName}>
          <label className="field">
            <span>{naming === 'new' ? 'New folder name' : 'Folder name'}</span>
            <input
              value={name}
              maxLength={MAX_FOLDER_NAME}
              placeholder="e.g. Unit 3"
              autoFocus
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="button button--primary"
            disabled={pending || !name.trim()}
          >
            {naming === 'new' ? 'Make folder' : 'Save name'}
          </button>
          <button type="button" className="button button--ghost" onClick={() => setNaming(null)}>
            Cancel
          </button>
        </form>
      ) : (
        open && (
          <div className="button-row">
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => {
                setName(open.name)
                setNaming('rename')
              }}
            >
              Rename folder
            </button>
            <button
              type="button"
              className="button button--danger button--small"
              disabled={pending}
              onClick={() => handleDelete(open)}
            >
              Delete folder
            </button>
          </div>
        )
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
