/** Students, plays and the class average (a dash until each has loaded). */
export function ClassStatTiles({
  studentCount,
  playCount,
  average,
}: {
  /** Null while loading. */
  studentCount: number | null
  /** Null while loading. */
  playCount: number | null
  average: number | null
}) {
  return (
    <>
      <div className="tile">
        <dt>Students</dt>
        <dd className="tile-value num">{studentCount ?? '—'}</dd>
        <dd className="tile-note">Joined with the code</dd>
      </div>
      <div className="tile">
        <dt>Plays</dt>
        <dd className="tile-value num">{playCount ?? '—'}</dd>
        <dd className="tile-note">Finished, practice not counted</dd>
      </div>
      <div className="tile">
        <dt>Class average</dt>
        <dd className="tile-value num">
          {average === null ? <span className="dash">—</span> : `${average}%`}
        </dd>
        <dd className="tile-note">
          {average === null ? 'No plays yet' : `Right answers across ${playCount ?? 0} plays`}
        </dd>
      </div>
    </>
  )
}
