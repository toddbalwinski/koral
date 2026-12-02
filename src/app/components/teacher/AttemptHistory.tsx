import { useState } from 'react'
import type { AttemptRow } from '@/lib/attempts'
import { formatSeconds } from '@/lib/attempts'
import { errorMessage } from '@/lib/errors'
import type { FinishedPlay } from '@/lib/games'

type AttemptHistoryProps = {
  gameTitle: string
  /** Show points (speed-bonus and Reef Runner games). */
  showPoints: boolean
  /** One student's finished plays of one game. */
  plays: readonly FinishedPlay[]
  /** Loads one play question by question. */
  loadAttempt: (play: FinishedPlay) => Promise<AttemptRow[]>
  onClose: () => void
}

type Loaded = { rows: AttemptRow[] } | { error: unknown } | 'loading'

const when = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const RESULT_LABEL: Record<AttemptRow['result'], string> = {
  right: '✓ Right',
  wrong: '✗ Wrong',
  timeout: '⏱ Time ran out',
}

/** "750 (500 + 250 speed)", or just "750" when there's no bonus or no recorded split. */
function pointsText(row: AttemptRow): string {
  const b = row.breakdown
  if (!b || (b.speed === 0 && b.streak === 0)) return String(row.points)
  const parts = [String(b.base)]
  if (b.speed) parts.push(`${b.speed} speed`)
  if (b.streak) parts.push(`${b.streak} streak`)
  return `${row.points} (${parts.join(' + ')})`
}

/**
 * Every play of one game by one student; open a play to see each question, what they answered,
 * the right answer, the points and how they split, and how long they took.
 */
export function AttemptHistory({
  gameTitle,
  showPoints,
  plays,
  loadAttempt,
  onClose,
}: AttemptHistoryProps) {
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({})
  // Oldest first for numbering; shown newest first.
  const numbered = [...plays]
    .sort((a, b) => new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime())
    .map((play, i) => ({ play, number: i + 1 }))
    .reverse()

  function open(play: FinishedPlay) {
    if (loaded[play.id]) return
    setLoaded((l) => ({ ...l, [play.id]: 'loading' }))
    loadAttempt(play).then(
      (rows) => setLoaded((l) => ({ ...l, [play.id]: { rows } })),
      (error: unknown) => setLoaded((l) => ({ ...l, [play.id]: { error } })),
    )
  }

  return (
    <section className="insight-block attempt-history" aria-labelledby="attempts-title">
      <div className="panel-head">
        <h3 className="section-title" id="attempts-title">
          Attempts: {gameTitle}
        </h3>
        <button type="button" className="button button--ghost button--small" onClick={onClose}>
          Close
        </button>
      </div>
      {numbered.map(({ play, number }) => {
        const state = loaded[play.id]
        return (
          <details
            key={play.id}
            className="attempt"
            onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && open(play)}
          >
            <summary>
              <strong>Attempt {number}</strong> · {when.format(new Date(play.completed_at))} ·{' '}
              {play.score} of {play.total} right
              {showPoints && ` · ${play.points ?? 0} points`}
            </summary>
            {state === 'loading' && <p className="muted">Loading…</p>}
            {state && state !== 'loading' && 'error' in state && (
              <p className="form-error" role="alert">
                Couldn't load this attempt: {errorMessage(state.error)}
              </p>
            )}
            {state && state !== 'loading' && 'rows' in state && (
              <div className="table-card">
                <table className="table attempt-table">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Question</th>
                      <th scope="col">Their answer</th>
                      <th scope="col">Right answer</th>
                      <th scope="col">Result</th>
                      <th scope="col">Points</th>
                      <th scope="col">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.rows.map((row) => (
                      <tr key={row.key} className={`attempt-row attempt-row--${row.result}`}>
                        <td>{row.number}</td>
                        <td>{row.prompt}</td>
                        <td>{row.answer}</td>
                        <td>{row.rightAnswer}</td>
                        <td>{RESULT_LABEL[row.result]}</td>
                        <td>{pointsText(row)}</td>
                        <td>{formatSeconds(row.seconds)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
        )
      })}
    </section>
  )
}
