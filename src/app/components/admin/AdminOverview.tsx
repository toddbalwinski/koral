import { useAsync } from '@/app/hooks/useAsync'
import { adminOverview } from '@/lib/adminApi'
import { errorMessage } from '@/lib/errors'

const when = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

/** How big Koral is, whether anything is going wrong, and what admins did lately. */
export function AdminOverview() {
  const { data, error } = useAsync(adminOverview, [])
  if (error)
    return (
      <p className="form-error" role="alert">
        {errorMessage(error)}
      </p>
    )
  if (!data) return <p className="muted">Loading…</p>
  const tiles: { label: string; value: number; note: string }[] = [
    { label: 'Teachers', value: data.teachers, note: `${data.newPeople} new people this week` },
    {
      label: 'Students',
      value: data.students,
      note:
        data.noRole === 1
          ? "1 person hasn't picked a side"
          : `${data.noRole} people haven't picked a side`,
    },
    { label: 'Classes', value: data.classes, note: `${data.games.toLocaleString()} games in them` },
    {
      label: 'Plays this week',
      value: data.playsThisWeek,
      note: `${data.plays.toLocaleString()} in all`,
    },
    { label: 'Errors this week', value: data.errorsThisWeek, note: "Seen in people's browsers" },
    { label: 'Worksheet drafts', value: data.draftsToday, note: 'Started in the last day' },
  ]
  return (
    <div className="panel">
      <dl className="tiles tiles--three">
        {tiles.map((t) => (
          <div className="tile" key={t.label}>
            <dt>{t.label}</dt>
            <dd className="tile-value num">{t.value.toLocaleString()}</dd>
            <dd className="tile-note">{t.note}</dd>
          </div>
        ))}
      </dl>
      <section className="insight-block" aria-labelledby="log-title">
        <h2 className="section-title" id="log-title">
          What admins did lately
        </h2>
        {data.log.length === 0 ? (
          <p className="empty-state">Nothing yet.</p>
        ) : (
          <ul className="admin-log">
            {data.log.map((entry) => (
              <li key={entry.id}>
                <span>
                  <strong>{entry.admin}</strong> {entry.action}
                  {entry.person && ` ${entry.person}`}
                  {entry.detail && <span className="muted"> {entry.detail}</span>}
                </span>
                <span className="muted num">{when.format(new Date(entry.at))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
