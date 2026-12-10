import { useEffect, useRef, useState } from 'react'
import { useAsync } from '@/app/hooks/useAsync'
import { errorMessage } from '@/lib/errors'
import { createTeacherInvite, inviteExpiry, listOpenInvites } from '@/lib/teacherInvites'

/**
 * Account -> Invite a teacher: makes a one-time code another teacher types when they sign up
 * (it lasts 14 days), and lists the codes still open.
 */
export function InviteTeacherDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const open = useAsync(listOpenInvites, [])
  const [code, setCode] = useState<string | null>(null)
  const [making, setMaking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  async function make() {
    setMaking(true)
    setError(null)
    try {
      setCode(await createTeacherInvite())
      setCopied(false)
      open.reload()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setMaking(false)
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setError("Couldn't copy. Select the code and copy it yourself.")
    }
  }

  return (
    <dialog
      ref={ref}
      className="invite-dialog card"
      onClose={onClose}
      aria-label="Invite a teacher"
    >
      <h2>Invite a teacher</h2>
      <p className="muted">
        Teacher accounts need an invite code. Give this one to a colleague: they type it after
        signing in and choosing "I'm a teacher". Each code works once and lasts 14 days.
      </p>

      {code ? (
        <div className="invite-new">
          <span className="invite-code">{code}</span>
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={() => void copy(code)}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      ) : null}
      <div className="button-row">
        <button
          type="button"
          className="button button--primary"
          onClick={() => void make()}
          disabled={making}
        >
          {making ? 'Making a code…' : code ? 'Make another code' : 'Make an invite code'}
        </button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <h3>Open invites</h3>
      {open.loading && <p className="muted">Loading…</p>}
      {open.error ? (
        <p className="form-error" role="alert">
          {errorMessage(open.error)}
        </p>
      ) : null}
      {open.data?.length === 0 && <p className="muted">No open invites.</p>}
      {open.data && open.data.length > 0 && (
        <ul className="invite-list">
          {open.data.map((invite) => (
            <li key={invite.code}>
              <span className="invite-code">{invite.code}</span>
              <span className="muted">{inviteExpiry(invite.expires_at)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="button-row">
        <button type="button" className="button button--ghost" onClick={() => ref.current?.close()}>
          Close
        </button>
      </div>
    </dialog>
  )
}
