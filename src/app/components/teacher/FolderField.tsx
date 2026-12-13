import { useId, useState } from 'react'
import { errorMessage } from '@/lib/errors'
import { createFolder, MAX_FOLDER_NAME } from '@/lib/folders'
import type { GameFolder } from '@/lib/folders'

const NEW = 'new'

/** Which folder a game goes in: one the class has, none, or a new one made on the spot. */
export function FolderField({
  classId,
  folders,
  value,
  onChange,
  onCreated,
}: {
  classId: string
  folders: readonly GameFolder[]
  value: string | null
  onChange: (folderId: string | null) => void
  /** A folder was made: reload the list. */
  onCreated: () => void
}) {
  const id = useId()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A folder made here, until the reloaded list has it.
  const [made, setMade] = useState<GameFolder | null>(null)
  const list = made && !folders.some((f) => f.id === made.id) ? [...folders, made] : folders

  async function add() {
    if (!name.trim() || pending) return
    setPending(true)
    setError(null)
    try {
      const folder = await createFolder(classId, name)
      setMade(folder)
      onChange(folder.id)
      onCreated()
      setAdding(false)
      setName('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="field">
      <label htmlFor={id}>{adding ? 'New folder name' : 'Folder'}</label>
      {adding ? (
        <div className="button-row">
          <input
            id={id}
            value={name}
            maxLength={MAX_FOLDER_NAME}
            placeholder="e.g. Unit 3"
            autoFocus
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              // Enter makes the folder; it must not submit the game form around it.
              if (e.key !== 'Enter') return
              e.preventDefault()
              void add()
            }}
          />
          <button
            type="button"
            className="button button--secondary button--small"
            disabled={pending || !name.trim()}
            onClick={() => void add()}
          >
            {pending ? 'Adding…' : 'Add'}
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => {
              setAdding(false)
              setError(null)
            }}
          >
            Cancel
          </button>
        </div>
      ) : (
        <select
          id={id}
          value={value ?? ''}
          onChange={(e) => {
            if (e.target.value === NEW) setAdding(true)
            else onChange(e.target.value || null)
          }}
        >
          <option value="">No folder</option>
          {list.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
          <option value={NEW}>New folder…</option>
        </select>
      )}
      {error && (
        <small className="form-error" role="alert">
          {error}
        </small>
      )}
    </div>
  )
}
