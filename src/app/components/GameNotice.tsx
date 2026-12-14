import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'

/**
 * A question for the player over a paused game, like How to play: leaving early, or the game
 * having gone away. Esc does `onCancel` (staying, where that's possible).
 */
export function GameNotice({
  title,
  children,
  actions,
  onCancel,
}: {
  title: string
  children: ReactNode
  /** The buttons; the first one with autoFocus gets the focus. */
  actions: ReactNode
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const el = ref.current
    el?.showModal()
    // Closed before it unmounts, so focus goes back to the button that opened it.
    return () => el?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="how-to card game-notice"
      role="alertdialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      // The game listens for keys on the window: keep the ones pressed in here.
      onKeyDown={(e) => e.stopPropagation()}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
      <div className="button-row">{actions}</div>
    </dialog>
  )
}
