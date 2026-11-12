import type { SkillRow } from '@/lib/insights'

/** Accuracy per skill, weakest first, with a bar; or how to get skills when there are none. */
export function SkillsTable({
  rows,
  caption,
  loading = false,
}: {
  rows: SkillRow[]
  caption: string
  loading?: boolean
}) {
  if (loading) return <p className="muted">Loading skills…</p>
  if (rows.length === 0) {
    return (
      <p className="empty-state">
        No skills yet. Give questions a skill in the question builder (questions from the bank
        already have one) to see how students do on each.
      </p>
    )
  }
  return (
    <div className="table-card card">
      <table className="table">
        <caption className="table-caption">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Skill</th>
            <th scope="col">Percent right</th>
            <th scope="col" className="num">
              Answers
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.topic}>
              <th scope="row">{row.topic}</th>
              <td>
                <span className="results-percent">
                  <span className="results-bar" aria-hidden="true">
                    <span style={{ width: `${row.percent}%` }} />
                  </span>
                  {row.percent}%
                </span>
              </td>
              <td className="num">
                {row.right} of {row.answered}{' '}
                <span className="muted">
                  ({row.questions} {row.questions === 1 ? 'question' : 'questions'})
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
