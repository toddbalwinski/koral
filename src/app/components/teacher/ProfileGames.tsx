import { AttemptHistory } from '@/app/components/teacher/AttemptHistory'
import { ASSIGNMENT_STATUS_LABEL, assignmentStatus, goalProgressKey } from '@/lib/assignments'
import { attemptRows } from '@/lib/attempts'
import type { AttemptRow } from '@/lib/attempts'
import { formatShortDate } from '@/lib/dates'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import { getQuestionSetVersion } from '@/lib/questionSets'
import { listAttemptAnswers, playPercent, rankByFor } from '@/lib/results'

/** One play's answers question by question, from the question set as it was then. */
async function loadPlayAttempt(play: FinishedPlay): Promise<AttemptRow[]> {
  if (!play.content_id) throw new Error('This play is too old to show by question.')
  const contentId = play.content_id
  const [set, answers] = await Promise.all([
    getQuestionSetVersion(contentId),
    listAttemptAnswers(play.id),
  ])
  return attemptRows(set, answers)
}

/** A student's games: plays, best, last played, status; a game's attempts open below. */
export function ProfileGames({
  games,
  own,
  studentId,
  progress,
  progressError,
  historyGame,
  onHistory,
}: {
  games: readonly ClassGame[]
  /** This student's plays, oldest first. */
  own: readonly FinishedPlay[]
  studentId: string
  /** When each student met each game's goal; undefined while loading. */
  progress: ReadonlyMap<string, string> | undefined
  progressError: string | undefined
  /** The game whose attempts are open. */
  historyGame: string | null
  onHistory: (gameId: string | null) => void
}) {
  const historyFor = games.find((g) => g.id === historyGame)
  return (
    <section className="insight-block" aria-labelledby="games-title">
      <h3 className="section-title" id="games-title">
        Games
      </h3>
      <div className="table-card card">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Game</th>
              <th scope="col" className="num">
                Plays
              </th>
              <th scope="col" className="num">
                Best
              </th>
              <th scope="col">Last played</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {games.map((game) => (
              <ProfileGameRow
                key={game.id}
                game={game}
                gamePlays={own.filter((p) => p.game_instance_id === game.id)}
                goalMetAt={progress?.get(goalProgressKey(game.id, studentId)) ?? null}
                progressLoaded={progress !== undefined}
                progressError={progressError}
                historyOpen={historyGame === game.id}
                onHistory={() => onHistory(historyGame === game.id ? null : game.id)}
              />
            ))}
          </tbody>
        </table>
      </div>
      {historyFor && (
        <AttemptHistory
          gameTitle={historyFor.title}
          showPoints={rankByFor(historyFor) === 'points'}
          plays={own.filter((p) => p.game_instance_id === historyFor.id)}
          loadAttempt={loadPlayAttempt}
          onClose={() => onHistory(null)}
        />
      )}
    </section>
  )
}

/** One game's row for the student. */
function ProfileGameRow({
  game,
  gamePlays,
  goalMetAt,
  progressLoaded,
  progressError,
  historyOpen,
  onHistory,
}: {
  game: ClassGame
  gamePlays: FinishedPlay[]
  goalMetAt: string | null
  progressLoaded: boolean
  progressError: string | undefined
  historyOpen: boolean
  onHistory: () => void
}) {
  const best = gamePlays.reduce<FinishedPlay | null>(
    (top, p) => (!top || playPercent(p) > playPercent(top) ? p : top),
    null,
  )
  const status = assignmentStatus(game.due_at, gamePlays, goalMetAt)
  return (
    <tr>
      <td>{game.title}</td>
      <td className="num">
        {gamePlays.length > 0 ? (
          <button
            type="button"
            className="link-button"
            aria-expanded={historyOpen}
            onClick={onHistory}
          >
            {gamePlays.length} {gamePlays.length === 1 ? 'play' : 'plays'}
          </button>
        ) : (
          0
        )}
      </td>
      <td className="num">
        {best ? `${best.score} of ${best.total}` : <span className="dash">—</span>}
      </td>
      <td className="muted">
        {gamePlays.length ? formatShortDate(gamePlays.at(-1)!.completed_at) : '—'}
      </td>
      <td>
        {progressLoaded || status === 'not-started' ? (
          <span className={`status status--${status}`}>{ASSIGNMENT_STATUS_LABEL[status]}</span>
        ) : (
          <span className="dash" title={progressError}>
            …
          </span>
        )}
      </td>
    </tr>
  )
}
