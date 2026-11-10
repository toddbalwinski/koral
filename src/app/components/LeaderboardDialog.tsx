import { useEffect, useRef } from 'react'
import { useAsync } from '@/app/hooks/useAsync'
import { errorMessage } from '@/lib/errors'
import { getLeaderboard } from '@/lib/games'

type LeaderboardDialogProps = {
  gameId: string
  title: string
  /** Ranked and shown by points instead of correct answers. */
  speedBonus: boolean
  onClose: () => void
}

/** Top scores for one game. Names are shortened by the server ("Ana P."). */
export function LeaderboardDialog({ gameId, title, speedBonus, onClose }: LeaderboardDialogProps) {
  const rows = useAsync(() => getLeaderboard(gameId), [gameId])
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="leaderboard card"
      onClose={onClose}
      aria-label={`${title} top scores`}
    >
      <h2>Top scores: {title}</h2>
      {rows.loading && <p className="muted">Loading…</p>}
      {rows.error ? (
        <p className="form-error" role="alert">
          {errorMessage(rows.error)}
        </p>
      ) : null}
      {rows.data?.length === 0 && <p className="muted">No scores yet. Be the first!</p>}
      <ol className="leaderboard-list">
        {rows.data?.map((row, i) => (
          <li
            key={i}
            className={row.isMe ? 'leaderboard-row leaderboard-row--me' : 'leaderboard-row'}
          >
            <span>{row.name || 'Student'}</span>
            <span>
              {speedBonus ? `${row.points.toLocaleString()} pts` : `${row.score} / ${row.total}`}
            </span>
          </li>
        ))}
      </ol>
      <button type="button" className="button button--primary" onClick={() => ref.current?.close()}>
        Close
      </button>
    </dialog>
  )
}
