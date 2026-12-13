import { useState } from 'react'
import { ClassReef } from '@/app/components/ClassReef'
import { Link } from '@/app/components/Link'
import { ClassBanner } from '@/app/components/student/ClassBanner'
import { PlayCard } from '@/app/components/student/PlayCard'
import { useGameSort } from '@/app/hooks/useGameSort'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import type { ClassRow } from '@/lib/classes'
import { changeText } from '@/lib/classReport'
import { GAME_SORTS, groupByFolder, sortGames } from '@/lib/gameShelf'
import type { GameSort } from '@/lib/gameShelf'
import type { GameInstance } from '@/lib/games'

/** One class: its games to do or finished, under the teacher's folders, with its reef and scores beside. */
export function StudentClassPage({
  klass,
  data,
  opening,
  onPlay,
  onLeaderboard,
}: {
  klass: ClassRow
  data: StudentGames
  opening: string | null
  onPlay: (game: GameInstance, practiceIds?: string[]) => void
  onLeaderboard: (game: GameInstance) => void
}) {
  const { todo, finished } = data.shelfOf(klass.id)
  const [picked, setPicked] = useState<'todo' | 'finished' | null>(null)
  // Until they pick: what's to do, or the finished games when nothing is.
  const tab = picked ?? (todo.length === 0 && finished.length > 0 ? 'finished' : 'todo')
  const [sort, setSort] = useGameSort('student', 'due')
  const folders = data.folders.filter((f) => f.class_id === klass.id)
  const groups = groupByFolder(sortGames(tab === 'todo' ? todo : finished, sort), folders)
  const headed = groups.some((g) => g.folder)
  const report = data.reportOf(klass)
  const teacher = data.teacherOf(klass.id)

  return (
    <main className="column student-home">
      <Link to="/" className="back-link">
        ← All classes
      </Link>
      <ClassBanner
        index={data.classList.findIndex((c) => c.id === klass.id)}
        className="class-banner--page"
      >
        <h1>{klass.name}</h1>
        <p>
          {teacher && `${teacher} · `}Grade {klass.grade_level}
        </p>
      </ClassBanner>

      <div className="student-grid">
        <section className="student-classes" aria-label="Games">
          <div className="shelf-bar">
            <div className="shelf-chips" role="group" aria-label="Which games">
              <button
                type="button"
                className="chip"
                aria-pressed={tab === 'todo'}
                onClick={() => setPicked('todo')}
              >
                To do <span className="num">{todo.length}</span>
              </button>
              <button
                type="button"
                className="chip"
                aria-pressed={tab === 'finished'}
                onClick={() => setPicked('finished')}
              >
                Finished <span className="num">{finished.length}</span>
              </button>
            </div>
            <label className="shelf-sort">
              <span>Sort</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as GameSort)}>
                {GAME_SORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {groups.length === 0 && (
            <p className="empty-state">
              {data.games.loading
                ? 'Loading your games…'
                : tab === 'finished'
                  ? 'Games you finish move here.'
                  : finished.length > 0
                    ? 'All done! Your finished games are under Finished.'
                    : 'No games yet. Check back soon!'}
            </p>
          )}
          {groups.map((group) => (
            <section
              key={group.folder?.id ?? 'loose'}
              className="game-group"
              aria-label={headed ? (group.folder?.name ?? 'More games') : undefined}
            >
              {headed && (
                <h2 className="game-group-title">
                  {group.folder?.name ?? 'More games'}{' '}
                  <span className="muted num">{group.games.length}</span>
                </h2>
              )}
              <ul className="play-grid">
                {group.games.map((game) => (
                  <PlayCard
                    key={game.id}
                    game={game}
                    best={data.bestScore(game.id)}
                    bestPoints={data.bestPoints(game.id)}
                    lock={data.lockOf(game)}
                    missed={data.missedIn(game.id)}
                    showLeaderboard={klass.leaderboard_enabled}
                    opening={opening}
                    onPlay={(practiceIds) => onPlay(game, practiceIds)}
                    onLeaderboard={() => onLeaderboard(game)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </section>

        <aside className="student-side" aria-label="Your scores and the class reef">
          <section className="panel-tonal class-score" aria-labelledby="class-score-title">
            <h2 className="section-title" id="class-score-title">
              How you're doing
            </h2>
            <p className="class-score-average num">
              {report.average === null ? <span className="dash">—</span> : `${report.average}%`}
            </p>
            <p className="muted">
              {report.average === null
                ? 'Play a game to see your average.'
                : `${report.played} of ${report.games} games played. ${changeText(report.change) ?? ''}`}
            </p>
            <Link to={`/progress/${klass.id}`} className="button button--secondary button--small">
              See my scores
            </Link>
          </section>
          {klass.reef_enabled && (
            <ClassReef
              classId={klass.id}
              className={klass.name}
              audience="student"
              canShop={klass.rewards_enabled}
              goal={{
                stars: klass.reef_goal_stars,
                reward: klass.reef_goal_reward,
                by: klass.reef_goal_by,
              }}
              refreshKey={data.sessions.data?.length ?? 0}
            />
          )}
        </aside>
      </div>
    </main>
  )
}
