import { useEffect, useRef } from 'react'
import type { GameTemplateInfo } from '@/games/templates'

/** The "?" in a game: how to play it, with the game paused behind. */
export function HowToPlay({
  info,
  facts,
  note,
  onClose,
}: {
  info: GameTemplateInfo
  facts: readonly string[]
  note: string | null
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.showModal()
    // Closed before it unmounts, so focus goes back to the "?" button.
    return () => el?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="how-to card"
      aria-labelledby="how-to-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // The game listens for keys on the window: keep the ones pressed in here.
      onKeyDown={(e) => e.stopPropagation()}
    >
      <h2 id="how-to-title">How to play {info.name}</h2>
      <p>{info.howToPlay}</p>
      <ul className="game-facts">
        {facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      {note && <p className="muted">{note}</p>}
      <button type="button" className="button button--primary" autoFocus onClick={onClose}>
        Back to the game
      </button>
    </dialog>
  )
}
