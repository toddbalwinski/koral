import { reefCatalogItem, STARTER_ITEMS } from '@/lib/reef'
import type { ReefCatalogItem } from '@/lib/reef'

/** The free starter building, once per class: pick one to place. */
export function StarterOffer({
  busy,
  onPick,
}: {
  busy: boolean
  onPick: (item: ReefCatalogItem) => void
}) {
  return (
    <section className="reef-starter" aria-labelledby="reef-starter-title">
      <h2 className="section-title" id="reef-starter-title">
        Your free starter
      </h2>
      <p className="muted">Pick one to put on the reef. It's free, once per class.</p>
      <div className="reef-starter-choices">
        {STARTER_ITEMS.map((id) => {
          const item = reefCatalogItem(id)!
          return (
            <button
              key={id}
              type="button"
              className="button button--secondary button--small"
              disabled={busy}
              onClick={() => onPick(item)}
            >
              {item.name}
            </button>
          )
        })}
      </div>
    </section>
  )
}
