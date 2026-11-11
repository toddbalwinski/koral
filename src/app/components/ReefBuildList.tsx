import { itemOf, ownerLabel, plotLabel } from '@/games/reef-world/plots'
import { PLOTS } from '@/lib/reefWorld'
import type { ReefPlacement } from '@/lib/reef'

/**
 * Everything on the reef as buttons, so the reef can be used without swimming or WebGL: pick one to
 * open its card (make it bigger, move it). Water has no place, so it isn't listed.
 */
export function ReefBuildList({
  items,
  selectedId,
  onSelect,
}: {
  items: readonly ReefPlacement[]
  selectedId: string | null
  onSelect: (placementId: string) => void
}) {
  const placed = items.filter((p) => p.x !== null)
  if (placed.length === 0) return null
  return (
    <section className="reef-build-list" aria-labelledby="reef-build-list-title">
      <h2 className="section-title" id="reef-build-list-title">
        On the reef
      </h2>
      <ul>
        {placed.map((p) => {
          const plot = PLOTS.find((q) => q.id === p.plotId)
          return (
            <li key={p.id}>
              <button
                type="button"
                className="button button--ghost button--small"
                aria-pressed={p.id === selectedId}
                onClick={() => onSelect(p.id)}
              >
                {itemOf(p)?.name ?? 'Something'}, level {p.level}, added by {ownerLabel(p)}
                {plot ? `, in ${plotLabel(plot)}` : ''}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
