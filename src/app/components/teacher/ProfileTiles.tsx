/** A student's average, plays, and how many of their games they've played. */
export function ProfileTiles({
  average,
  plays,
  gamesPlayed,
  games,
}: {
  average: number | null
  plays: number
  gamesPlayed: number
  games: number
}) {
  return (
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
        <dd className="tile-value num">{plays}</dd>
        <dd className="tile-note">Finished, practice not counted</dd>
      </div>
      <div className="tile">
        <dt>Games played</dt>
        <dd className="tile-value num">
          {gamesPlayed} <span className="tile-of">of {games}</span>
        </dd>
        <dd className="tile-note">Games in this class</dd>
      </div>
    </dl>
  )
}
