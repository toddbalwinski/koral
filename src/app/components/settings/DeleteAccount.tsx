import { useEffect, useRef, useState } from 'react'
import { signOut } from '@/lib/auth'
import { errorMessage } from '@/lib/errors'
import { deleteMyAccount } from '@/lib/profiles'

const PHRASE = 'delete my account'

/**
 * Deleting your account, on purpose hard to do by accident: a button opens a dialog that lists
 * what goes, and its Delete button works only once the whole phrase is typed.
 */
export function DeleteAccount({ loses, keeps }: { loses: readonly string[]; keeps?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="button button--danger" onClick={() => setOpen(true)}>
        Delete my account…
      </button>
      {open && <DeleteDialog loses={loses} keeps={keeps} onClose={() => setOpen(false)} />}
    </>
  )
}

function DeleteDialog({
  loses,
  keeps,
  onClose,
}: {
  loses: readonly string[]
  keeps?: string
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [typed, setTyped] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = typed.trim().toLowerCase() === PHRASE

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="invite-dialog card"
      aria-labelledby="delete-title"
      onClose={onClose}
      onCancel={(e) => pending && e.preventDefault()}
    >
      <h2 id="delete-title">Delete your account?</h2>
      <p>This deletes, for good:</p>
      <ul className="delete-list">
        {loses.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {keeps && <p className="muted">{keeps}</p>}
      <form
        className="delete-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!ready || pending) return
          setPending(true)
          setError(null)
          deleteMyAccount()
            .then(() => signOut())
            .catch((err: unknown) => {
              setError(`We couldn't delete your account: ${errorMessage(err)}`)
              setPending(false)
            })
        }}
      >
        <label className="field">
          <span>
            Type <strong>{PHRASE}</strong> to go ahead
          </span>
          <input
            value={typed}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setTyped(e.target.value)}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="button-row">
          <button
            type="button"
            className="button button--primary"
            disabled={pending}
            onClick={() => ref.current?.close()}
          >
            Keep my account
          </button>
          <button type="submit" className="button button--danger" disabled={!ready || pending}>
            {pending ? 'Deleting…' : 'Delete for good'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
