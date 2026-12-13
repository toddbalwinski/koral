import { GameCover } from '@/app/components/GameCover'
import { formatShortDate, isPast } from '@/lib/dates'
import type { GameInstance } from '@/lib/games'

/** The big "Play next" card for the first unplayed, unlocked game. */
export function PlayNextCard({
  game,
  className,
  opening,
  onPlay,
}: {
  game: GameInstance
  /** The class it's for, when the student has several. */
  className?: string
  /** The game being opened, if any. */
  opening: string | null
  onPlay: () => void
}) {
  return (
    <button type="button" className="play-next" onClick={onPlay} disabled={opening !== null}>
      <GameCover template={game.template} className="play-next-cover" />
      <span className="play-next-body">
        <span className="play-next-label">Play next{className && ` in ${className}`}</span>
        <span className="play-next-title">{game.title}</span>
        {game.due_at && (
          <span className="play-next-due">
            {isPast(game.due_at) ? 'Was due' : 'Due'} {formatShortDate(game.due_at)}
          </span>
        )}
        <span className="button button--primary">{opening === game.id ? 'Opening…' : 'Play'}</span>
      </span>
    </button>
  )
}
