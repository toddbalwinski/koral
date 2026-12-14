import { useState } from 'react'
import { ClassReef } from '@/app/components/ClassReef'
import { GameShelfBar } from '@/app/components/GameShelfBar'
import type { ShelfChip } from '@/app/components/GameShelfBar'
import { Link } from '@/app/components/Link'
import { MenuButton } from '@/app/components/MenuButton'
import { ClassBanner } from '@/app/components/student/ClassBanner'
import { PlayCard } from '@/app/components/student/PlayCard'
import { useGameSort } from '@/app/hooks/useGameSort'
import { useMenuDismiss } from '@/app/hooks/useMenuDismiss'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import type { ClassRow } from '@/lib/classes'
import { changeText } from '@/lib/classReport'
import { errorMessage } from '@/lib/errors'
import type { GameFolder } from '@/lib/folders'
import { groupByFolder, sortGames, studentGamesInView } from '@/lib/gameShelf'
import type { MyMarks, StudentView } from '@/lib/gameShelf'
import type { GameInstance } from '@/lib/games'
import { markMyGame } from '@/lib/studentMarks'
import type { StudentMark } from '@/lib/studentMarks'

/**
 * One class: its games to do or finished, under the teacher's folders, or in the student's own
 * folders and archive; with its reef and scores beside.
 */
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
  const shelf = data.shelfOf(klass.id)
  const todo = studentGamesInView(shelf, 'todo')
  const finished = studentGamesInView(shelf, 'finished')
  const [picked, setPicked] = useState<StudentView | null>(null)
  const myFolders = (data.myFolders.data ?? []).filter((f) => f.class_id === klass.id)
  const openFolder =
    picked && typeof picked === 'object' ? myFolders.find((f) => f.id === picked.folder) : undefined
  // Until they pick: what's to do, or the finished games when nothing is. A deleted folder goes back to that.
  const fallback = todo.length === 0 && finished.length > 0 ? 'finished' : 'todo'
  const view: StudentView = picked && (typeof picked !== 'object' || openFolder) ? picked : fallback
  const [sort, setSort] = useGameSort('student', 'due')
  const [error, setError] = useState<string | null>(null)
  const shown = sortGames(studentGamesInView(shelf, view), sort)
  // To do and Finished go under the teacher's folders; the student's own folders and archive are one list.
  const groups =
    view === 'todo' || view === 'finished'
      ? groupByFolder(
          shown,
          data.folders.filter((f) => f.class_id === klass.id),
        )
      : [{ folder: null, games: shown }]
  const headed = groups.some((g) => g.folder)
  useMenuDismiss()

  const chips: ShelfChip[] = (
    [
      ['todo', 'To do'],
      ['finished', 'Finished'],
      ...myFolders.map((f) => [{ folder: f.id }, f.name] as const),
      ['archived', 'Archived'],
    ] as [StudentView, string][]
  ).map(([chip, label]) => ({
    key: typeof chip === 'object' ? chip.folder : chip,
    label,
    count: studentGamesInView(shelf, chip).length,
    pressed: JSON.stringify(chip) === JSON.stringify(view),
    pick: () => setPicked(chip),
  }))

  async function mark(
    game: GameInstance,
    marks: Partial<Pick<StudentMark, 'pinned' | 'archived_at' | 'folder_id'>>,
  ) {
    try {
      await markMyGame(game, marks)
      setError(null)
      data.marks.reload()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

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
          <GameShelfBar
            classId={klass.id}
            table="student_folders"
            chips={chips}
            openFolder={openFolder}
            sort={sort}
            onSort={setSort}
            onFoldersChanged={data.myFolders.reload}
            onFolderMade={(folder) => setPicked({ folder })}
            onFolderDeleted={() => {
              setPicked(null)
              data.marks.reload()
            }}
          />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          {groups.length === 0 && (
            <p className="empty-state">
              {data.games.loading
                ? 'Loading your games…'
                : view === 'finished'
                  ? 'Games you finish move here.'
                  : view === 'archived'
                    ? 'Nothing archived. Archive a game from its More menu to put it away here.'
                    : typeof view === 'object'
                      ? 'No games here. Move one in from its More menu.'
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
                    menu={
                      <MyGameMenu
                        title={game.title}
                        mine={game.mine}
                        folders={myFolders}
                        onMark={(marks) => void mark(game, marks)}
                      />
                    }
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

/** A student's own actions for one game: pin it, file it in one of their folders, archive it. */
function MyGameMenu({
  title,
  mine,
  folders,
  onMark,
}: {
  title: string
  mine: MyMarks
  folders: readonly GameFolder[]
  onMark: (marks: Partial<Pick<StudentMark, 'pinned' | 'archived_at' | 'folder_id'>>) => void
}) {
  return (
    <details className="menu">
      <summary className="button button--ghost button--small">
        More<span className="visually-hidden"> for {title}</span>
      </summary>
      <div className="menu-list">
        <MenuButton onPick={() => onMark({ pinned: !mine.pinned })}>
          {mine.pinned ? 'Unpin' : 'Pin to top'}
        </MenuButton>
        {folders
          .filter((f) => f.id !== mine.folder)
          .map((f) => (
            <MenuButton key={f.id} onPick={() => onMark({ folder_id: f.id })}>
              Move to {f.name}
            </MenuButton>
          ))}
        {mine.folder && (
          <MenuButton onPick={() => onMark({ folder_id: null })}>Take out of folder</MenuButton>
        )}
        <MenuButton
          onPick={() => onMark({ archived_at: mine.archived ? null : new Date().toISOString() })}
        >
          {mine.archived ? 'Restore' : 'Archive'}
        </MenuButton>
      </div>
    </details>
  )
}
