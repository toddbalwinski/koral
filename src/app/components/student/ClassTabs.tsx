import type { ClassRow } from '@/lib/classes'

/** With several classes: one tab per class, with how many games are left to play. */
export function ClassTabs({
  classes,
  shownId,
  toPlay,
  onPick,
}: {
  classes: readonly ClassRow[]
  shownId: string | undefined
  toPlay: (classId: string) => number
  onPick: (classId: string) => void
}) {
  return (
    <nav className="class-tabs" aria-label="Your classes">
      {classes.map((c) => {
        const left = toPlay(c.id)
        return (
          <button
            key={c.id}
            type="button"
            className="class-tab"
            aria-pressed={c.id === shownId}
            onClick={() => onPick(c.id)}
          >
            <span className="class-tab-name">{c.name}</span>
            <span className="class-tab-meta">{left === 0 ? 'All played' : `${left} to play`}</span>
          </button>
        )
      })}
    </nav>
  )
}
