import { useState } from 'react'
import { Avatar } from '@/app/components/GameCover'
import { Link } from '@/app/components/Link'
import { AttemptHistory } from '@/app/components/teacher/AttemptHistory'
import { ColumnChart } from '@/app/components/teacher/ColumnChart'
import { SkillsTable } from '@/app/components/teacher/SkillsTable'
import { useAsync } from '@/app/hooks/useAsync'
import {
  ASSIGNMENT_STATUS_LABEL,
  assignmentStatus,
  goalProgressKey,
  isForStudent,
} from '@/lib/assignments'
import type { ClassStudent } from '@/lib/classes'
import { formatShortDate } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { listPlaySessions } from '@/lib/games'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import { attemptRows } from '@/lib/attempts'
import { skillAccuracy, studentQuestions } from '@/lib/insights'
import { tryParseQuestionSet } from '@/lib/questionSet'
import { getQuestionSetVersion } from '@/lib/questionSets'
import {
  averagePercent,
  listAttemptAnswers,
  listGoalProgress,
  listPlayAnswers,
  rankByFor,
} from '@/lib/results'

type StudentProfileProps = {
  classId: string
  student: ClassStudent
  games: ClassGame[]
  /** The class's finished plays; this student's are picked out. */
  plays: FinishedPlay[]
}

const percent = (p: FinishedPlay) => Math.round((p.score / p.total) * 100)

/** One student: how they're doing, every game, and the questions they find hard or easy. */
export function StudentProfile({
  classId,
  student,
  games: classGames,
  plays,
}: StudentProfileProps) {
  // Only the games meant for this student (a group's review isn't theirs to play).
  const games = classGames.filter((g) => isForStudent(g, student.studentId))
  const own = plays
    .filter((p) => p.student_id === student.studentId)
    .sort((a, b) => new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime())
  const sessionIds = own.map((p) => p.id)
  const answers = useAsync(() => listPlayAnswers(sessionIds), [sessionIds.join(',')])
  // Completed means the goal was met (game-design §9).
  const progress = useAsync(() => listGoalProgress(classId), [classId, plays.length])
  // The game whose attempts are open, if any.
  const [historyGame, setHistoryGame] = useState<string | null>(null)
  const gameIds = games.map((g) => g.id)
  // Practice rounds (missed questions, played from home) are kept out of scores; shown apart here.
  const practice = useAsync(
    () => listPlaySessions(gameIds, { practice: true }),
    [gameIds.join(',')],
  )
  const ownPractice = (practice.data ?? []).filter((p) => p.student_id === student.studentId)
  const average = averagePercent(own)
  const playedGames = new Set(own.map((p) => p.game_instance_id))
  const last = own.at(-1)
  const questionSets = games.flatMap((g) => {
    const set = tryParseQuestionSet(g.questionSet)
    return set ? [{ title: g.title, questions: set.questions }] : []
  })
  const { toWorkOn, strengths } = studentQuestions(questionSets, answers.data ?? [])
  const skills = skillAccuracy(
    games.map((g) => ({
      id: g.id,
      questions: tryParseQuestionSet(g.questionSet)?.questions ?? [],
    })),
    own,
    answers.data ?? [],
  )
  // The last 12 plays keep the chart readable.
  const recent = own.slice(-12)

  return (
    <div className="panel profile">
      <Link to={`/classes/${classId}/students`} className="back-link">
        ← All students
      </Link>
      <header className="profile-head">
        <Avatar id={student.studentId} name={student.displayName} />
        <div>
          <h2 className="profile-name">{student.displayName}</h2>
          <p className="muted">
            Joined {formatShortDate(student.joinedAt)}
            {last && ` · Last played ${formatShortDate(last.completed_at)}`}
          </p>
        </div>
      </header>

      <dl className="tiles tiles--three">
        <div className="tile">
          <dt>Average</dt>
          <dd className="tile-value num">
            {average === null ? <span className="dash">—</span> : `${average}%`}
          </dd>
          <dd className="tile-note">Right answers across all plays</dd>
        </div>
        <div className="tile">
          <dt>Plays</dt>
          <dd className="tile-value num">{own.length}</dd>
          <dd className="tile-note">Finished, practice not counted</dd>
        </div>
        <div className="tile">
          <dt>Games played</dt>
          <dd className="tile-value num">
            {playedGames.size} <span className="tile-of">of {games.length}</span>
          </dd>
          <dd className="tile-note">Games in this class</dd>
        </div>
      </dl>

      {own.length > 0 && (
        <section className="insight-block" aria-labelledby="scores-title">
          <h3 className="section-title" id="scores-title">
            Scores over time
          </h3>
          <ColumnChart
            label={`${student.displayName}'s scores, oldest first`}
            columns={recent.map((p) => {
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
              {games.map((game) => {
                const gamePlays = own.filter((p) => p.game_instance_id === game.id)
                const best = gamePlays.reduce<FinishedPlay | null>(
                  (top, p) => (!top || percent(p) > percent(top) ? p : top),
                  null,
                )
                const status = assignmentStatus(
                  game.due_at,
                  gamePlays,
                  progress.data?.get(goalProgressKey(game.id, student.studentId)) ?? null,
                )
                return (
                  <tr key={game.id}>
                    <td>{game.title}</td>
                    <td className="num">
                      {gamePlays.length > 0 ? (
                        <button
                          type="button"
                          className="link-button"
                          aria-expanded={historyGame === game.id}
                          onClick={() => setHistoryGame(historyGame === game.id ? null : game.id)}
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
                      {progress.data || status === 'not-started' ? (
                        <span className={`status status--${status}`}>
                          {ASSIGNMENT_STATUS_LABEL[status]}
                        </span>
                      ) : (
                        <span
                          className="dash"
                          title={progress.error ? errorMessage(progress.error) : undefined}
                        >
                          …
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {(() => {
          const game = games.find((g) => g.id === historyGame)
          if (!game) return null
          return (
            <AttemptHistory
              gameTitle={game.title}
              showPoints={rankByFor(game) === 'points'}
              plays={own.filter((p) => p.game_instance_id === game.id)}
              loadAttempt={async (play) => {
                if (!play.content_id) throw new Error('This play is too old to show by question.')
                const contentId = play.content_id
                const [set, answers] = await Promise.all([
                  getQuestionSetVersion(contentId),
                  listAttemptAnswers(play.id),
                ])
                return attemptRows(set, answers)
              }}
              onClose={() => setHistoryGame(null)}
            />
          )
        })()}
      </section>

      <section className="insight-block" aria-labelledby="practice-title">
        <h3 className="section-title" id="practice-title">
          Practice at home
        </h3>
        {practice.error ? (
          <p className="form-error" role="alert">
            Couldn't load practice rounds: {errorMessage(practice.error)}
          </p>
        ) : practice.loading ? (
          <p className="muted">Loading practice…</p>
        ) : ownPractice.length === 0 ? (
          <p className="empty-state">
            No practice rounds yet. After a game, students can practice the questions they missed.
          </p>
        ) : (
          <>
            <p className="insight-finding">
              {ownPractice.length} practice {ownPractice.length === 1 ? 'round' : 'rounds'},{' '}
              {ownPractice.reduce((n, p) => n + p.score, 0)} of{' '}
              {ownPractice.reduce((n, p) => n + p.total, 0)} questions right. Not counted in scores.
            </p>
            <ul className="work-list">
              {ownPractice.slice(0, 8).map((p) => (
                <li key={p.id} className="work-row">
                  <p className="work-prompt">
                    {games.find((g) => g.id === p.game_instance_id)?.title ?? 'A game'}
                  </p>
                  <p className="muted">
                    {formatShortDate(p.completed_at)} · {p.score} of {p.total} right
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="insight-block" aria-labelledby="work-title">
        <h3 className="section-title" id="work-title">
          Questions to work on
        </h3>
        {answers.error ? (
          <p className="form-error" role="alert">
            Couldn't load answers: {errorMessage(answers.error)}
          </p>
        ) : answers.loading ? (
          <p className="muted">Loading answers…</p>
        ) : toWorkOn.length === 0 ? (
          <p className="empty-state">
            {own.length === 0
              ? 'Nothing yet: questions show here once they play.'
              : 'Nothing to work on: every question answered so far was right.'}
          </p>
        ) : (
          <ul className="work-list">
            {toWorkOn.slice(0, 8).map((r) => (
              <li key={r.question.id} className="work-row">
                <p className="work-prompt">{r.question.prompt}</p>
                <p className="muted">
                  {r.gameTitle} · {r.right} of {r.answered} right
                  {r.wrong.length > 0 &&
                    ` · Answered ${r.wrong
                      .map((w) => (w.count > 1 ? `${w.answer} (${w.count}×)` : w.answer))
                      .join(', ')}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {skills.length > 0 && (
        <section className="insight-block" aria-labelledby="skills-title">
          <h3 className="section-title" id="skills-title">
            Skills
          </h3>
          <SkillsTable rows={skills} caption="Their answers by skill, weakest first." />
        </section>
      )}

      {strengths.length > 0 && (
        <section className="insight-block" aria-labelledby="strengths-title">
          <h3 className="section-title" id="strengths-title">
            Strengths
          </h3>
          <p className="muted">Right every time, answered twice or more:</p>
          <ul className="strength-list">
            {strengths.slice(0, 12).map((r) => (
              <li key={r.question.id}>{r.question.prompt}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
