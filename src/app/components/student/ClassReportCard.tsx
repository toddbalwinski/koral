import { Link } from '@/app/components/Link'
import { ClassBanner } from '@/app/components/student/ClassBanner'
import { changeText } from '@/lib/classReport'
import type { ClassReport } from '@/lib/classReport'

/** One class on My progress: the average, then what it's made of. */
export function ClassReportCard({ report, index }: { report: ClassReport; index: number }) {
  const due = [
    report.onTime > 0 && `${report.onTime} on time`,
    report.late > 0 && `${report.late} late`,
    report.missing > 0 && `${report.missing} missing`,
  ].filter(Boolean)
  const change = changeText(report.change)
  return (
    <li className="class-card">
      <ClassBanner index={index} className="class-banner--small">
        <h3>
          <Link to={`/progress/${report.classId}`}>{report.name}</Link>
        </h3>
      </ClassBanner>
      <div className="class-card-body">
        <p className="class-score-average num">
          {report.average === null ? <span className="dash">—</span> : `${report.average}%`}
          <small>average</small>
        </p>
        <span className="reef-goal-bar" aria-hidden="true">
          <span style={{ width: `${report.average ?? 0}%` }} />
        </span>
        <dl className="class-score-facts">
          <div>
            <dt>Games played</dt>
            <dd className="num">
              {report.played} of {report.games}
            </dd>
          </div>
          <div>
            <dt>Stars</dt>
            <dd className="num">
              {report.stars} of {report.games * 3}
            </dd>
          </div>
          <div>
            <dt>Due dates</dt>
            <dd className="num">{due.length ? due.join(', ') : 'None yet'}</dd>
          </div>
          {change && (
            <div>
              <dt>Lately</dt>
              <dd>{change}</dd>
            </div>
          )}
        </dl>
      </div>
    </li>
  )
}
