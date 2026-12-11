import type { ReefPlacement } from '@/lib/reef'
import { feedLine } from '@/lib/reefFeed'

/** What is new on the reef: the first six, and how many more. */
export function FreshList({ fresh }: { fresh: readonly ReefPlacement[] }) {
  return (
    <>
      <ul>
        {fresh.slice(0, 6).map((p) => (
          <li key={p.id}>{feedLine(p)}</li>
        ))}
      </ul>
      {fresh.length > 6 && <p className="muted">…and {fresh.length - 6} more.</p>}
    </>
  )
}
