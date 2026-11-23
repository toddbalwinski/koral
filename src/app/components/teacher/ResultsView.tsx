import { ReviewMaker } from '@/app/components/teacher/ReviewMaker'
import { useAsync } from '@/app/hooks/useAsync'
import type { ClassStudent } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { correctAnswerText } from '@/lib/grading'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import {
  answersByQuestion,
  listGoalStatus,
  listPlayAnswers,
  pickPlays,
  questionAccuracy,
  rankByFor,
} from '@/lib/results'
import { goalDescription, goalFromGame } from '@/lib/gamePresets'
import { wrongAnswers } from '@/lib/insights'
import type { QuestionSet } from '@/lib/types'

/** Right/wrong marks, so results never rely on colour alone. */
const MARK = { right: '✓', wrong: '✗' } // taste-skill-ignore: text marks, not emoji

type ResultsViewProps = {
  game: ClassGame
  questionSet: QuestionSet
  students: ClassStudent[]
  /** Finished plays of this game. */
  plays: FinishedPlay[]
  onClose: () => void
  /** A review game was made from these results (the games list should reload). */
  onReviewMade?: () => void
}

function Mark({ correct }: { correct: boolean | undefined }) {
  if (correct === undefined) {
    return (
      <span className="result-mark result-mark--none">
        <span aria-hidden="true">—</span>
        <span className="visually-hidden">Not answered</span>
      </span>
    )
  }
  return (
    <span className={correct ? 'result-mark result-mark--right' : 'result-mark result-mark--wrong'}>
      <span aria-hidden="true">{correct ? MARK.right : MARK.wrong}</span>
      <span className="visually-hidden">{correct ? 'Right' : 'Wrong'}</span>
    </span>
  )
}

function GoalMark({ met, loading }: { met: boolean | undefined; loading: boolean }) {
  if (met === undefined) return <span className="muted">{loading ? '…' : '—'}</span>
  return met ? (
    <span className="result-mark result-mark--right">
      <span aria-hidden="true">{MARK.right}</span> Met
    </span>
  ) : (
    <span className="muted">Not yet</span>
  )
}

/** Per-question accuracy and a student × question grid for one game. */
export function ResultsView({
  game,
  questionSet,
  students,
  plays,
  onClose,
  onReviewMade = () => {},
}: ResultsViewProps) {
  // Same rule as the class leaderboard: speed-bonus and Reef Runner games rank by points.
  const rankBy = rankByFor(game)
  const { best, latest } = pickPlays(plays, rankBy)
  const sessionIds = [...new Set([...best.values(), ...latest.values()].map((p) => p.id))].sort()
  const answers = useAsync(() => listPlayAnswers(sessionIds), [sessionIds.join(',')])
  // Reloaded when plays change, since a new play can meet the goal.
  const goals = useAsync(() => listGoalStatus(game.id), [game.id, plays.length])
  const goal = goalFromGame(game)
  const metCount = [...(goals.data?.values() ?? [])].filter(Boolean).length

  const questions = questionSet.questions
  const accuracy = questionAccuracy(questionSet, best.values(), answers.data ?? [])
  // Wrong answers from the same plays the accuracy uses: each student's best.
  const bestIds = new Set([...best.values()].map((p) => p.id))
  const bestAnswers = (answers.data ?? []).filter((a) => bestIds.has(a.session_id))

  return (
    <section className="card results" aria-labelledby={`results-${game.id}`}>
      <div className="panel-head">
        <h3 id={`results-${game.id}`}>Results: {game.title}</h3>
        <button type="button" className="button button--ghost" onClick={onClose}>
          Close
        </button>
      </div>

      {answers.error ? (
        <p className="form-error" role="alert">
          {errorMessage(answers.error)}
        </p>
      ) : answers.loading ? (
        <p className="muted">Loading results…</p>
      ) : plays.length === 0 ? (
        <p className="muted">No one has finished this game yet.</p>
      ) : (
        <>
          <div className="table-card">
            <table className="table">
              <caption className="table-caption">
                Questions, most missed first
                <span className="table-sub">
                  Uses each student's best play by {rankBy === 'points' ? 'points' : 'score'} (
                  {best.size} {best.size === 1 ? 'student' : 'students'}).
                </span>
              </caption>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Question</th>
                  <th scope="col">Correct answer</th>
                  <th scope="col">Percent correct</th>
                  <th scope="col">Common wrong answers</th>
                </tr>
              </thead>
              <tbody>
                {accuracy.map((row) => (
                  <tr key={row.question.id}>
                    <td>Q{row.index + 1}</td>
                    <th scope="row" className="results-prompt">
                      {row.question.prompt}
                    </th>
                    <td>{correctAnswerText(row.question)}</td>
                    <td>
                      {row.percent === null ? (
                        <span className="muted">No answers yet</span>
                      ) : (
                        <span className="results-percent">
                          <span className="results-bar" aria-hidden="true">
                            <span style={{ width: `${row.percent}%` }} />
                          </span>
                          {row.percent}%{' '}
                          <span className="muted">
                            ({row.correct} of {row.answered})
                          </span>
                        </span>
                      )}
                    </td>
                    <td className="results-wrong">
                      {(() => {
                        const wrong = wrongAnswers(row.question, bestAnswers).slice(0, 3)
                        return wrong.length === 0 ? (
                          <span className="dash">—</span>
                        ) : (
                          wrong.map((w) => (
                            <span key={w.answer} className="wrong-chip">
                              {w.answer} <span className="muted num">×{w.count}</span>
                            </span>
                          ))
                        )
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ReviewMaker
            game={game}
            questionSet={questionSet}
            accuracy={accuracy}
            bestPlays={[...best.values()]}
            answers={bestAnswers}
            students={students}
            onMade={onReviewMade}
          />

          <div className="table-card">
            <table className="table results-grid">
              <caption className="table-caption">
                Each student's most recent play
                <span className="table-sub">
                  {MARK.right} right, {MARK.wrong} wrong, — not answered (or the question changed
                  since they played). Goal: {goalDescription(goal, game.lives !== null)}.
                  {goals.data &&
                    ` ${metCount} of ${students.length} ${students.length === 1 ? 'student' : 'students'} met it on any play.`}
                  {goals.error
                    ? ` Couldn't load who met the goal: ${errorMessage(goals.error)}`
                    : null}
                </span>
              </caption>
              <thead>
                <tr>
                  <th scope="col">Student</th>
                  <th scope="col">Score</th>
                  {rankBy === 'points' && <th scope="col">Points</th>}
                  <th scope="col">Goal</th>
                  {questions.map((q, i) => (
                    <th scope="col" key={q.id} title={q.prompt}>
                      Q{i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((student) => {
                  const play = latest.get(student.studentId)
                  const marks = answersByQuestion(play, answers.data ?? [])
                  return (
                    <tr key={student.studentId}>
                      <th scope="row">{student.displayName}</th>
                      <td>{play ? `${play.score} / ${play.total}` : 'Not played'}</td>
                      {rankBy === 'points' && (
                        <td>{play ? (play.points ?? 0).toLocaleString() : '—'}</td>
                      )}
                      <td>
                        <GoalMark
                          met={goals.data?.get(student.studentId)}
                          loading={goals.loading}
                        />
                      </td>
                      {questions.map((q) => (
                        <td key={q.id}>
                          <Mark correct={play ? marks.get(q.id) : undefined} />
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
