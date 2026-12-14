import { useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '@/lib/errors'
import { createFolder, deleteFolder, MAX_FOLDER_NAME, renameFolder } from '@/lib/folders'
import type { FolderTable, GameFolder } from '@/lib/folders'
import { GAME_SORTS } from '@/lib/gameShelf'
import type { GameSort } from '@/lib/gameShelf'

/** One chip above the list: a view (all games, a folder, the archive...) and how many games it has. */
export type ShelfChip = {
  key: string
  label: string
  count: number
  pressed: boolean
  pick: () => void
}

/**
 * Above a game list: its views as chips, the sort, and making, renaming or deleting folders. The
 * teacher's class folders, or a student's own (`table`).
 */
export function GameShelfBar({
  classId,
  table = 'game_folders',
  chips,
  openFolder,
  sort,
  onSort,
  onFoldersChanged,
  onFolderMade,
  onFolderDeleted,
}: {
  classId: string
  table?: FolderTable
  chips: readonly ShelfChip[]
  /** The folder whose games are showing, which can be renamed or deleted. */
  openFolder?: GameFolder
  sort: GameSort
  onSort: (sort: GameSort) => void
  onFoldersChanged: () => void
  /** Open the new folder. */
  onFolderMade: (id: string) => void
  /** Leave the deleted folder; its games are in no folder now. */
  onFolderDeleted: () => void
}) {
  /** The open name form: a new folder, or renaming the open one. */
  const [naming, setNaming] = useState<'new' | 'rename' | null>(null)
  const [name, setName] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const open = openFolder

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
      if (naming === 'rename' && open) await renameFolder(open.id, name, table)
      else onFolderMade((await createFolder(classId, name, table)).id)
    })
  }

  function handleDelete(folder: GameFolder) {
    if (!window.confirm(`Delete the folder "${folder.name}"? Its games stay, in no folder.`)) return
    void run(async () => {
      await deleteFolder(folder.id, table)
      onFolderDeleted()
    })
  }

  return (
    <div className="shelf">
      <div className="shelf-bar">
        <div className="shelf-chips" role="group" aria-label="Folders">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="chip"
              aria-pressed={chip.pressed}
              onClick={() => {
                setNaming(null)
                setError(null)
                chip.pick()
              }}
            >
              {chip.label} <span className="num">{chip.count}</span>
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
