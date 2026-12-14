import { GameCover } from '@/app/components/GameCover'
import { templateInfo } from '@/games/templates'
import type { ReactNode } from 'react'
import { formatShortDate, isPast } from '@/lib/dates'
import { labelName } from '@/lib/gameShelf'
import type { FinishedPlay, GameInstance } from '@/lib/games'

type PlayCardProps = {
  game: GameInstance
  best: FinishedPlay | null
  bestPoints: number
  /** Why it can't be started now ("Closed", ...), or null. */
  lock: string | null
  /** Questions missed in the latest play. */
  missed: string[]
  showLeaderboard: boolean
  opening: string | null
  onPlay: (practiceIds?: string[]) => void
  onLeaderboard: () => void
  /** The student's own actions for it (pin, folder, archive). */
  menu?: ReactNode
}

/** One game on the shelf: the card, "Practice N missed", and "Top scores". */
export function PlayCard({
  game,
  best,
  bestPoints,
  lock,
  missed,
  showLeaderboard,
  opening,
  onPlay,
  onLeaderboard,
  menu,
}: PlayCardProps) {
  // Gentle nudge only: past due and not played yet. Never red.
  const overdue = !best && game.due_at !== null && isPast(game.due_at)
  return (
    <li className="play-item">
      <button
        type="button"
        className="play-card"
        onClick={() => onPlay()}
        disabled={opening !== null || lock !== null}
      >
        <GameCover template={game.template} className="play-card-cover" />
        <span className="play-card-body">
          <span className="play-card-title">
            {game.pinned && (
              <span className="pin" title="Pinned">
                <span aria-hidden="true">📌</span>
                <span className="visually-hidden">Pinned: </span>
              </span>
            )}
            {game.title}
          </span>
          {game.label && (
            <span className={`pill game-label game-label--${game.label}`}>
              {labelName(game.label)}
            </span>
          )}
          <span className="play-card-meta">
            {templateInfo(game.template).name}
            {game.due_at && !overdue && ` · Due ${formatShortDate(game.due_at)}`}
          </span>
          {/* Every card has the same parts, so a row of cards ends level. */}
          <span className="play-card-foot">
            <span className="play-card-best">
              <BestLine game={game} best={best} bestPoints={bestPoints} overdue={overdue} />
            </span>
            <span className={lock ? 'play-card-lock' : 'button button--primary button--small'}>
              {lock ?? (opening === game.id ? 'Opening…' : best ? 'Play again' : 'Play')}
            </span>
          </span>
        </span>
      </button>
      {missed.length > 0 && (
        <button
          type="button"
          className="button button--secondary button--small"
          onClick={() => onPlay(missed)}
          disabled={opening !== null}
        >
          Practice {missed.length} missed
        </button>
      )}
      {showLeaderboard && (
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={onLeaderboard}
        >
          Top scores
        </button>
      )}
      {menu}
    </li>
  )
}

/** "Was due ...", "Not played yet", or the best score in the game's own scoring. */
function BestLine({
  game,
  best,
  bestPoints,
  overdue,
}: {
  game: GameInstance
  best: FinishedPlay | null
  bestPoints: number
  overdue: boolean
}) {
  if (overdue) {
    return <span className="play-card-due">Was due {formatShortDate(game.due_at!)}</span>
  }
  if (!best) return <>Not played yet</>
  if (templateInfo(game.template).scoring === 'points') {
    return <>{`Best: ${bestPoints.toLocaleString()} points`}</>
  }
  return <>{`Best: ${best.score} of ${best.total}`}</>
}
