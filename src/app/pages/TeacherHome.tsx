import { Link } from '@/app/components/Link'
import { ReefThumb } from '@/app/components/teacher/ReefThumb'
import { useAsync } from '@/app/hooks/useAsync'
import { listMembers } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { classFinding } from '@/lib/classSummary'
import { errorMessage } from '@/lib/errors'
import { listGamesForClasses, listPlaySessions } from '@/lib/games'

/** The teacher's home: every class as a card, with its reef on top and what needs attention below. */
export function TeacherHome({
  firstName,
  classes,
  onNewClass,
}: {
  firstName: string
  classes: readonly ClassRow[]
  onNewClass: () => void
}) {
  const classIds = classes.map((c) => c.id)
  const key = classIds.join(',')
  const loaded = useAsync(async () => {
    const [games, members] = await Promise.all([
      listGamesForClasses(classIds),
      listMembers(classIds),
    ])
    // Only games still in use: the archive can hold years of plays this page doesn't need.
    const active = games.filter((g) => !g.archived_at)
    return { games: active, members, plays: await listPlaySessions(active.map((g) => g.id)) }
  }, [key])

  return (
    <div className="column">
      <header className="home-head">
        <div className="title-row">
          <h1 className="greeting">Hi, {firstName}</h1>
          <p className="lede">
            {classes.length === 1 ? 'Your class' : `Your ${classes.length} classes`}, and what each
            one needs from you.
          </p>
        </div>
        <button type="button" className="button button--primary" onClick={onNewClass}>
          + New class
        </button>
      </header>
      {loaded.error ? (
        <p className="form-error" role="alert">
          {errorMessage(loaded.error)}
        </p>
      ) : null}
      <ul className="class-cards" data-tour="class-cards">
        {classes.map((c) => {
          const games = loaded.data?.games.filter((g) => g.class_id === c.id)
          const students = loaded.data?.members.filter((m) => m.class_id === c.id)
          return (
            <li key={c.id} className="class-card">
              {c.reef_enabled ? (
                <Link
                  to={`/classes/${c.id}/reef/explore`}
                  className="class-card-reef"
                  aria-label={`Explore ${c.name}'s reef`}
                >
                  <ReefThumb classId={c.id} />
                  <span className="button button--primary button--small" aria-hidden="true">
                    Explore the reef
                  </span>
                </Link>
              ) : (
                <Link to={`/classes/${c.id}/reef`} className="class-card-reef class-card-reef--off">
                  The class reef is off
                </Link>
              )}
              <div className="class-card-body">
                <h2>
                  <Link to={`/classes/${c.id}`}>{c.name}</Link>
                </h2>
                <p className="muted num">
                  Grade {c.grade_level}
                  {students && games && (
                    <>
                      {' · '}
                      {students.length} {students.length === 1 ? 'student' : 'students'}
                      {' · '}
                      {games.length} {games.length === 1 ? 'game' : 'games'}
                    </>
                  )}
                </p>
                <p className="class-card-finding">
                  {students && games && loaded.data
                    ? classFinding(
                        c.join_code,
                        students.map((s) => s.student_id),
                        games,
                        loaded.data.plays,
                      )
                    : 'Loading…'}
                </p>
                <div className="button-row">
                  <Link to={`/classes/${c.id}`} className="button button--secondary button--small">
                    Open class
                  </Link>
                  <Link
                    to={`/classes/${c.id}/insights`}
                    className="button button--ghost button--small"
                  >
                    Insights
                  </Link>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
