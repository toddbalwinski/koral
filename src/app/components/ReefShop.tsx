import { ReefItemIcon } from '@/app/components/ReefScene'
import { REEF_PER_STUDENT, shopLabel } from '@/lib/reef'
import type { ReefCatalogItem, ReefKind } from '@/lib/reef'

const GROUPS: { kind: ReefKind; title: string }[] = [
  { kind: 'creature', title: 'Creatures and plants' },
  { kind: 'decor', title: 'Decorations' },
  { kind: 'water', title: 'Water' },
]

/** The reef shop: every item the student can buy, grouped, each saying what it needs. */
export function ReefShop({
  items,
  unlocked,
  water,
  coins,
  mine,
  full,
  paused,
  busy,
  onBuy,
}: {
  /** The items on sale here (buildings only where plots can be chosen). */
  items: readonly ReefCatalogItem[]
  unlocked: number
  water: string
  coins: number
  /** Things this student has placed. */
  mine: number
  full: boolean
  paused: boolean
  busy: boolean
  onBuy: (item: ReefCatalogItem) => void
}) {
  return (
    <section className="reef-shop" aria-labelledby="reef-shop-title">
      <div className="panel-head">
        <h2 className="section-title" id="reef-shop-title">
          Reef shop
        </h2>
        <p className="muted num">
          You've added {mine} of {REEF_PER_STUDENT}
        </p>
      </div>
      {GROUPS.map((group) => (
        <div key={group.kind} className="reef-shop-group">
          <h3 className="reef-shop-group-title">{group.title}</h3>
          <ul className="reef-shop-grid">
            {items
              .filter((i) => i.kind === group.kind)
              .map((item) => {
                const { label, canBuy } = shopLabel(item, { unlocked, water, coins, full, paused })
                return (
                  <li
                    key={item.id}
                    className={
                      item.unlock > unlocked
                        ? 'reef-shop-item reef-shop-item--locked'
                        : 'reef-shop-item'
                    }
                  >
                    <ReefItemIcon itemId={item.id} />
                    <span className="reef-shop-name">{item.name}</span>
                    <span className="reef-shop-price num">{item.price} coins</span>
                    <button
                      type="button"
                      className={
                        canBuy
                          ? 'button button--primary button--small'
                          : 'button button--secondary button--small'
                      }
                      disabled={busy || !canBuy}
                      aria-label={canBuy ? `Buy ${item.name} for ${item.price} coins` : undefined}
                      onClick={() => onBuy(item)}
                    >
                      {label}
                    </button>
                  </li>
                )
              })}
          </ul>
        </div>
      ))}
      <p className="muted reef-shop-note">
        Stars your class earns unlock new things. Your coins are yours to spend; a teacher who
        removes something gives the coins back.
      </p>
    </section>
  )
}
