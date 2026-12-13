import { Link } from '@/app/components/Link'
import { StarGlyph } from '@/app/components/StarGlyph'
import { ClassReportCard } from '@/app/components/student/ClassReportCard'
import { ColumnChart } from '@/app/components/teacher/ColumnChart'
import { templateInfo } from '@/games/templates'
import type { ClassRow } from '@/lib/classes'
import { changeText, classReport, compareClasses } from '@/lib/classReport'
import { formatShortDate } from '@/lib/dates'
import type { FinishedPlay, GameInstance } from '@/lib/games'
import { badges } from '@/lib/badges'
import { averagePercent } from '@/lib/results'

type ProgressPageProps = {
  classes: readonly ClassRow[]
  /** From the URL: just this class, or null for all of them. */
  classId: string | null
  games: GameInstance[]
  /** The student's own finished plays (RLS gives students only theirs). */
  plays: FinishedPlay[]
  /** How many practice and review rounds they've finished (for the Reviewer badge). */
  practiceRounds?: number
  /** Their longest run of days in a row with a play. */
  bestStreak?: number
}

const percent = (p: FinishedPlay) => Math.round((p.score / p.total) * 100)

/** A student's own progress: how they're doing in each class, every game, and flashcards to study. */
export function ProgressPage({
  classes,
  classId,
  games: allGames,
  plays,
  practiceRounds = 0,
  bestStreak = 0,
}: ProgressPageProps) {
  const klass = classes.find((c) => c.id === classId)
  const reports = classes.map((c) => classReport(c, allGames, plays))
  // Games they never played and the teacher has put away aren't theirs to worry about.
  const played = new Set(plays.map((p) => p.game_instance_id))
  const games = allGames.filter(
    (g) => (!klass || g.class_id === klass.id) && (!g.archived_at || played.has(g.id)),
  )
  const gameIds = new Set(games.map((g) => g.id))
  const own = plays
    .filter((p) => !klass || gameIds.has(p.game_instance_id))
    .sort((a, b) => new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime())
  const average = averagePercent(own)
  const badgeList = badges(own, practiceRounds, bestStreak)
  const bestStars = (gameId: string) =>
    Math.max(0, ...own.filter((p) => p.game_instance_id === gameId).map((p) => p.stars ?? 0))
  const stars = games.reduce((sum, g) => sum + bestStars(g.id), 0)
  const playedHere = games.filter((g) => played.has(g.id)).length
  const report = klass && reports.find((r) => r.classId === klass.id)
  const className = (id: string) => classes.find((c) => c.id === id)?.name ?? ''

  return (
    <main className="column student-home progress">
      <header className="title-row">
        <h1 className="greeting">{klass ? `My progress in ${klass.name}` : 'My progress'}</h1>
        <p className="lede">
          {own.length === 0
            ? 'Play a game and your progress shows up here.'
            : ((klass ? null : compareClasses(reports)) ??
              `You've played ${playedHere} ${playedHere === 1 ? 'game' : 'games'} ${own.length} ${own.length === 1 ? 'time' : 'times'}, averaging ${average}%.`)}
        </p>
      </header>

      {classes.length > 1 && (
        <nav className="shelf-chips" aria-label="Show progress for">
          <Link to="/progress" className="chip" aria-current={klass ? undefined : 'page'}>
            All classes
          </Link>
          {classes.map((c) => (
            <Link
              key={c.id}
              to={`/progress/${c.id}`}
              className="chip"
              aria-current={c.id === klass?.id ? 'page' : undefined}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}

      {!klass && classes.length > 0 && (
        <section className="insight-block" aria-labelledby="by-class">
          <h2 className="section-title" id="by-class">
            By class
          </h2>
          <ul className="class-cards">
            {reports.map((r, i) => (
              <ClassReportCard key={r.classId} report={r} index={i} />
            ))}
          </ul>
        </section>
      )}

      <dl className="tiles">
        <div className="tile">
          <dt>Average</dt>
          <dd className="tile-value num">
            {average === null ? <span className="dash">—</span> : `${average}%`}
          </dd>
          <dd className="tile-note">
            {changeText(report?.change ?? null) ?? 'Right answers in your games'}
          </dd>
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
            {playedHere} <span className="tile-of">of {games.length}</span>
          </dd>
          <dd className="tile-note">
            {report && report.missing > 0
              ? `${report.missing} past due`
              : klass
                ? 'In this class'
                : 'In your classes'}
          </dd>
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

      {!klass && (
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
      )}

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
                          {templateInfo(game.template).name}
                          {!klass && classes.length > 1 && ` · ${className(game.class_id)}`}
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
