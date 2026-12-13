import { useState } from 'react'
import { isMuted, setMuted } from '@/games/sound'
import { canReadAloud } from '@/lib/speech'
import type { ScoreUpdate } from '@/lib/types'

/** The game's top bar: title, score, points and streak, then How to play, Mute, Read aloud and Exit. */
export function GamePlayerBar({
  title,
  preview,
  progress,
  total,
  showPoints,
  points,
  streak,
  readAloud,
  onToggleReadAloud,
  onHelp,
  onClose,
}: {
  title: string
  /** Not saved: a teacher's preview. */
  preview: boolean
  progress: ScoreUpdate | null
  total: number
  showPoints: boolean
  points: number
  streak: number
  readAloud: boolean
  onToggleReadAloud: () => void
  /** Opens how to play, or null when there's no game running to explain. */
  onHelp: (() => void) | null
  onClose: () => void
}) {
  const [muted, setMutedState] = useState(isMuted)
  return (
    <header className="game-player-bar">
      <span className="game-player-title">
        {title}
        {preview && <span className="pill pill--light">Preview</span>}
      </span>
      <span className="game-player-score">
        <span className="num">
          {progress?.score ?? 0} / {progress?.total ?? total}
        </span>{' '}
        right
        {showPoints && (
          <span className="game-player-points num">{points.toLocaleString()} pts</span>
        )}
        {streak >= 2 && <span className="game-player-streak">{streak} in a row!</span>}
      </span>
      {onHelp && (
        <button
          type="button"
          className="button button--ghost-light game-player-help"
          aria-label="How to play"
          title="How to play"
          onClick={onHelp}
        >
          ?
        </button>
      )}
      <button
        type="button"
        className="button button--ghost-light"
        onClick={() => {
          setMuted(!muted)
          setMutedState(!muted)
        }}
      >
        {muted ? 'Unmute' : 'Mute'}
      </button>
      {canReadAloud() && (
        <button
          type="button"
          className="button button--ghost-light"
          aria-pressed={readAloud}
          onClick={onToggleReadAloud}
        >
          Read aloud
        </button>
      )}
      <button type="button" className="button button--ghost-light" onClick={onClose}>
        Exit
      </button>
    </header>
  )
}
