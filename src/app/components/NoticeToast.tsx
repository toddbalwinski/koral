import { useEffect, useState } from 'react'

/** A short message: what happened, and what it means or what to do. `id` is new for each one. */
export type Notice = { id: number; title: string; text: string }

const SHOW_MS = 10_000

/**
 * A quiet message in the bottom right. It goes away by itself, but waits while someone is pointing
 * at it or has tabbed into it. The live region is always on the page, so screen readers announce
 * a message when it appears, without interrupting.
 */
export function NoticeToast({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  return (
    <div role="status">{notice && <Toast key={notice.id} notice={notice} onClose={onClose} />}</div>
  )
}

function Toast({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (held) return
    const timer = window.setTimeout(onClose, SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [held, onClose])
  return (
    <div
      className="notice-toast"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="notice-toast-text">
        <strong>{notice.title}</strong>
        <p>{notice.text}</p>
      </div>
      <button type="button" className="button button--ghost button--small" onClick={onClose}>
        OK
      </button>
    </div>
  )
}
