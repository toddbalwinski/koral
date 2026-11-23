import { Link } from '@/app/components/Link'
import { StarGlyph } from '@/app/components/StarGlyph'
import { ColumnChart } from '@/app/components/teacher/ColumnChart'
import { GAME_TEMPLATES } from '@/games/templates'
import { formatShortDate } from '@/lib/dates'
import type { FinishedPlay, GameInstance } from '@/lib/games'
import { badges } from '@/lib/badges'
import { averagePercent } from '@/lib/results'

type ProgressPageProps = {
  games: GameInstance[]
  /** The student's own finished plays (RLS gives students only theirs). */
  plays: FinishedPlay[]
  /** How many practice and review rounds they've finished (for the Reviewer badge). */
  practiceRounds?: number
  /** Their longest run of days in a row with a play. */
  bestStreak?: number
}

const percent = (p: FinishedPlay) => Math.round((p.score / p.total) * 100)

/** A student's own progress: how they're doing, every game, and flashcards to study. */
export function ProgressPage({
  games,
  plays,
  practiceRounds = 0,
  bestStreak = 0,
}: ProgressPageProps) {
  const own = [...plays].sort(
    (a, b) => new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime(),
  )
  const average = averagePercent(own)
  const badgeList = badges(own, practiceRounds, bestStreak)
  const bestStars = (gameId: string) =>
    Math.max(0, ...own.filter((p) => p.game_instance_id === gameId).map((p) => p.stars ?? 0))
  const stars = games.reduce((sum, g) => sum + bestStars(g.id), 0)
  const played = games.filter((g) => own.some((p) => p.game_instance_id === g.id))
  // The improvement worth saying: recent plays against earlier ones.
  const half = Math.floor(own.length / 2)
  const earlier = own.length >= 4 ? averagePercent(own.slice(0, half)) : null
  const recent = own.length >= 4 ? averagePercent(own.slice(own.length - half)) : null

  return (
    <main className="column student-home progress">
      <header className="title-row">
        <h1 className="greeting">My progress</h1>
        <p className="lede">
          {own.length === 0
            ? 'Play a game and your progress shows up here.'
            : earlier !== null && recent !== null && recent > earlier
              ? `You're improving: your recent games average ${recent}%, up from ${earlier}%.`
              : `You've played ${played.length} ${played.length === 1 ? 'game' : 'games'} ${own.length} ${own.length === 1 ? 'time' : 'times'}, averaging ${average}%.`}
        </p>
      </header>

      <dl className="tiles">
        <div className="tile">
          <dt>Average</dt>
          <dd className="tile-value num">
            {average === null ? <span className="dash">—</span> : `${average}%`}
          </dd>
          <dd className="tile-note">Right answers in your games</dd>
        </div>
        <div className="tile">
          <dt>Plays</dt>
          <dd className="tile-value num">{own.length}</dd>
          <dd className="tile-note">Practice not counted</dd>
        </div>
        <div className="tile">
          <dt>Stars</dt>
          <dd className="tile-value num">
            {stars} <span className="tile-of">of {games.length * 3}</span>
          </dd>
          <dd className="tile-note">Your best in each game</dd>
        </div>
        <div className="tile">
          <dt>Games played</dt>
          <dd className="tile-value num">
            {played.length} <span className="tile-of">of {games.length}</span>
          </dd>
          <dd className="tile-note">In your classes</dd>
        </div>
      </dl>

      {own.length > 0 && (
        <section className="insight-block" aria-labelledby="my-scores">
          <h2 className="section-title" id="my-scores">
            My scores
          </h2>
          <ColumnChart
            label="Your scores, oldest first"
            columns={own.slice(-12).map((p) => {
              const game = games.find((g) => g.id === p.game_instance_id)
              return {
                label: formatShortDate(p.completed_at),
                value: percent(p),
                detail: `${game?.title ?? 'A game'}, ${formatShortDate(p.completed_at)}: ${p.score} of ${p.total}`,
              }
            })}
          />
        </section>
      )}

      <section className="insight-block" aria-labelledby="my-badges">
        <h2 className="section-title" id="my-badges">
          Badges{' '}
          <span className="muted num">
            {badgeList.filter((b) => b.earned).length} of {badgeList.length}
          </span>
        </h2>
        <ul className="badge-grid">
          {badgeList.map((b) => (
            <li key={b.id} className={b.earned ? 'badge badge--earned' : 'badge'}>
              <span className="badge-medal" aria-hidden="true">
                <StarGlyph />
              </span>
              <strong>{b.name}</strong>
              <span className="muted">{b.description}</span>
              <span className="visually-hidden">{b.earned ? 'Earned' : 'Not yet'}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="insight-block" aria-labelledby="my-games">
        <h2 className="section-title" id="my-games">
          My games
        </h2>
        {games.length === 0 ? (
          <p className="empty-state">No games yet. Join a class from your home page.</p>
        ) : (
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
                  <th scope="col">Stars</th>
                  <th scope="col">
                    <span className="visually-hidden">Study</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {games.map((game) => {
                  const gamePlays = own.filter((p) => p.game_instance_id === game.id)
                  const best = gamePlays.reduce<FinishedPlay | null>(
                    (top, p) => (!top || percent(p) > percent(top) ? p : top),
                    null,
                  )
                  const starCount = bestStars(game.id)
                  return (
                    <tr key={game.id}>
                      <td>
                        {game.title}
                        <span className="table-sub muted">
                          {GAME_TEMPLATES[game.template].name}
                        </span>
                      </td>
                      <td className="num">{gamePlays.length}</td>
                      <td className="num">
                        {best ? `${best.score} of ${best.total}` : <span className="dash">—</span>}
                      </td>
                      <td>
                        <span className="stars" aria-label={`${starCount} of 3 stars`}>
                          {[0, 1, 2].map((i) => (
                            <span
                              key={i}
                              className={i < starCount ? 'star star--on' : 'star'}
                              aria-hidden="true"
                            >
                              <StarGlyph />
                            </span>
                          ))}
                        </span>
                      </td>
                      <td className="table-actions">
                        {gamePlays.length > 0 && game.reveal_answers && (
                          <Link
                            to={`/study/${game.id}`}
                            className="button button--secondary button--small"
                          >
                            Study
                          </Link>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
