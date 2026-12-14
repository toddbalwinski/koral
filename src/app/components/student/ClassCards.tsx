import { ClassBanner } from '@/app/components/student/ClassBanner'
import { Link } from '@/app/components/Link'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import { formatShortDate, isPast } from '@/lib/dates'
import { studentGamesInView } from '@/lib/gameShelf'

/** The student's classes, one card each: whose class it is, what's waiting, and how they're doing. */
export function ClassCards({ data }: { data: StudentGames }) {
  return (
    <section className="student-classes" aria-labelledby="classes-title" data-tour="games">
      <h2 className="section-title" id="classes-title">
        Your classes
      </h2>
      <ul className="class-cards">
        {data.classList.map((klass, index) => {
          const todo = studentGamesInView(data.shelfOf(klass.id), 'todo')
          const listed = todo.length > 3 ? 2 : 3
          const report = data.reportOf(klass)
          const teacher = data.teacherOf(klass.id)
          return (
            <li key={klass.id} className="class-card">
              <ClassBanner index={index}>
                <h3>
                  <Link to={`/classes/${klass.id}`}>{klass.name}</Link>
                </h3>
                <p>{teacher ?? `Grade ${klass.grade_level}`}</p>
              </ClassBanner>
              <div className="class-card-body">
                <p className="class-card-todo">
                  {todo.length === 0 ? 'All done here' : `${todo.length} to do`}
                </p>
                {todo.length === 0 ? (
                  <p className="muted">
                    {report.games === 0
                      ? 'No games yet. Check back soon!'
                      : 'You’ve played every game. Play one again to beat your best.'}
                  </p>
                ) : (
                  <ul className="class-card-games">
                    {todo.slice(0, listed).map((game) => (
                      <li key={game.id}>
                        <span>{game.title}</span>
                        {game.due_at && (
                          <span className="muted">
                            {isPast(game.due_at) ? 'Was due' : 'Due'} {formatShortDate(game.due_at)}
                          </span>
                        )}
                      </li>
                    ))}
                    {todo.length > listed && (
                      <li className="muted">and {todo.length - listed} more</li>
                    )}
                  </ul>
                )}
              </div>
              <div className="class-card-foot">
                <span className="num">
                  {report.average === null ? 'No scores yet' : `Average ${report.average}%`}
                </span>
                <span className="num muted">
                  {report.played} of {report.games} played
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
