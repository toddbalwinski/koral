import type { ReactNode } from 'react'
import { Avatar } from '@/app/components/GameCover'
import { Link } from '@/app/components/Link'
import { ColumnChart } from '@/app/components/teacher/ColumnChart'
import { SkillsTable } from '@/app/components/teacher/SkillsTable'
import { useAsync } from '@/app/hooks/useAsync'
import type { ClassStudent } from '@/lib/classes'
import { formatShortDate } from '@/lib/dates'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import {
  FALLING_BY,
  LOW_AVERAGE,
  skillAccuracy,
  studentsNeedingHelp,
  weeklyProgress,
} from '@/lib/insights'
import { tryParseQuestionSet } from '@/lib/questionSet'
import { listPlayAnswers } from '@/lib/results'

type InsightsPanelProps = {
  classId: string
  students: ClassStudent[]
  games: ClassGame[]
  plays: FinishedPlay[]
  /** The class reef panel, when the reef is on. */
  reef?: ReactNode
}

/** Who needs help and why, and how the class is doing week by week. */
export function InsightsPanel({ classId, students, games, plays, reef }: InsightsPanelProps) {
  const flags = studentsNeedingHelp(students, games, plays)
  // Skills: every answer in the class's scored plays, grouped by the questions' skills.
  const playIds = plays.map((p) => p.id).sort()
  const answers = useAsync(() => listPlayAnswers(playIds), [playIds.join(',')])
  const skills = skillAccuracy(
    games.map((g) => ({
      id: g.id,
      questions: tryParseQuestionSet(g.questionSet)?.questions ?? [],
    })),
    plays,
    answers.data ?? [],
  )
  const weeks = weeklyProgress(plays, 8)
  const thisWeek = weeks.at(-1)!
  const lastWeek = weeks.at(-2)!
  const change =
    thisWeek.average !== null && lastWeek.average !== null
      ? thisWeek.average - lastWeek.average
      : null

  return (
    <div className="panel insights">
      <section className="insight-block" aria-labelledby="help-title">
        <div className="panel-head">
          <h2 className="section-title" id="help-title">
            Students who may need help{' '}
            <span className="muted num">
              {flags.length} of {students.length}
            </span>
          </h2>
        </div>
        {students.length === 0 ? (
          <p className="empty-state">
            No students yet. Insights appear once students join and play.
          </p>
        ) : flags.length === 0 ? (
          <p className="empty-state">
            No one is flagged right now: everyone who has played averages {LOW_AVERAGE}% or more, no
            one's scores are falling, and no due games are unplayed.
          </p>
        ) : (
          <ul className="help-list">
            {flags.map(({ student, reasons, average, plays: count }) => (
              <li key={student.studentId} className="help-row">
                <Avatar id={student.studentId} name={student.displayName} />
                <div className="help-main">
                  <Link
                    to={`/classes/${classId}/students/${student.studentId}`}
                    className="help-name"
                  >
                    {student.displayName}
                  </Link>
                  <ul className="help-reasons">
                    {reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
                <p className="help-average num">
                  {average === null ? <span className="dash">—</span> : `${average}%`}
                  <small>
                    {count} {count === 1 ? 'play' : 'plays'}
                  </small>
                </p>
              </li>
            ))}
          </ul>
        )}
        <p className="insight-note">
          Flagged when a student averages under {LOW_AVERAGE}%, drops {FALLING_BY} points or more
          between earlier and recent plays, misses a due game, or hasn't played yet.
        </p>
      </section>

      <section className="insight-block" aria-labelledby="skills-title">
        <div className="panel-head">
          <h2 className="section-title" id="skills-title">
            Skills
          </h2>
        </div>
        <SkillsTable
          rows={skills}
          loading={answers.loading}
          caption="How the class does on each skill, weakest first (every scored answer)."
        />
      </section>

      <section className="insight-block" aria-labelledby="progress-title">
        <div className="panel-head">
          <h2 className="section-title" id="progress-title">
            Class progress, last 8 weeks
          </h2>
        </div>
        <p className="insight-finding">
          {thisWeek.plays === 0
            ? 'No plays yet this week.'
            : `This week: ${thisWeek.plays} ${thisWeek.plays === 1 ? 'play' : 'plays'} by ${thisWeek.students} of ${students.length} students, averaging ${thisWeek.average}%`}
          {change !== null &&
            ` (${change === 0 ? 'same as' : `${change > 0 ? '+' : ''}${change} points vs`} last week)`}
          {thisWeek.plays > 0 && '.'}
        </p>
        <ColumnChart
          label="Class average by week"
          columns={weeks.map((w) => ({
            label: formatShortDate(w.start.toISOString()),
            value: w.average,
            detail: `Week of ${formatShortDate(w.start.toISOString())}: ${
              w.average === null
                ? 'no plays'
                : `${w.average}%, ${w.plays} plays by ${w.students} students`
            }`,
          }))}
        />
        <div className="table-card card">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Week of</th>
                <th scope="col" className="num">
                  Plays
                </th>
                <th scope="col" className="num">
                  Students who played
                </th>
                <th scope="col" className="num">
                  Average
                </th>
              </tr>
            </thead>
            <tbody>
              {[...weeks].reverse().map((w) => (
                <tr key={w.start.toISOString()}>
                  <td>{formatShortDate(w.start.toISOString())}</td>
                  <td className="num">{w.plays}</td>
                  <td className="num">
                    {w.students} of {students.length}
                  </td>
                  <td className="num">
                    {w.average === null ? <span className="dash">—</span> : `${w.average}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {/* The reef last: the screen's question is who needs help. */}
      {reef}
    </div>
  )
}
