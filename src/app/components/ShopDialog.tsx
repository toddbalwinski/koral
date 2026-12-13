import { useEffect, useRef } from 'react'
import { GAME_TEMPLATES } from '@/games/templates'
import { CosmeticPreview } from '@/app/components/CosmeticPreview'
import { COSMETICS, COSMETIC_SLOTS, shopState } from '@/lib/cosmetics'
import type { CosmeticSlot, EquippedCosmetics } from '@/lib/cosmetics'

type ShopDialogProps = {
  balance: number
  owned: ReadonlySet<string>
  equipped: EquippedCosmetics
  /** A buy or equip is in flight. */
  busy: boolean
  error: string | null
  onBuy: (itemId: string) => void
  onEquip: (slot: CosmeticSlot, itemId: string | null) => void
  onClose: () => void
}

/** Where a student sees each thing they buy. */
const WHERE: Record<CosmeticSlot, string> = {
  'reef-shell': 'The shell on your turtle.',
  'boat-sail': 'The sail on your ship.',
  'boat-hull': 'The body of your ship.',
  'fish-burst': 'The bubbles when you catch the right fish.',
  'target-rings': 'The targets you hit.',
  'target-cursor': 'The aim that follows your finger or mouse.',
}

/**
 * The cosmetics shop (context/game-design.md §12): every item, its fixed price, and what the
 * student owns and wears. Nothing random, no limited stock, no nudges to spend.
 */
export function ShopDialog({
  balance,
  owned,
  equipped,
  busy,
  error,
  onBuy,
  onEquip,
  onClose,
}: ShopDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return (
    <dialog ref={ref} className="shop card" onClose={onClose} aria-label="Shop">
      <div className="panel-head">
        <h2>Shop</h2>
        <span className="shop-balance">You have {balance} coins</span>
      </div>
      <p>
        Buy new looks for your games. Each picture shows what changes. Looks are just for fun: they
        never change your score.
      </p>
      <p className="muted">
        You earn coins for questions you get right for the first time, and for new stars.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {COSMETIC_SLOTS.map(({ slot, game, label }) => (
        <section key={slot} className="shop-slot">
          <h3>
            {GAME_TEMPLATES[game].name}: {label}
          </h3>
          <p className="muted">{WHERE[slot]}</p>
          <ul className="shop-items">
            <li className={equipped[slot] ? 'shop-item' : 'shop-item shop-item--on'}>
              <CosmeticPreview slot={slot} look={null} />
              <span className="shop-item-name">Classic {label.toLowerCase()}</span>
              {equipped[slot] ? (
                <button
                  type="button"
                  className="button button--secondary button--small"
                  disabled={busy}
                  onClick={() => onEquip(slot, null)}
                >
                  Wear
                </button>
              ) : (
                <button type="button" className="button button--ghost button--small" disabled>
                  Wearing
                </button>
              )}
            </li>
            {COSMETICS.filter((c) => c.slot === slot).map((item) => {
              const state = shopState(item, { owned, equipped, balance })
              return (
                <li
                  key={item.id}
                  className={state === 'equipped' ? 'shop-item shop-item--on' : 'shop-item'}
                >
                  <CosmeticPreview slot={slot} look={item.look} />
                  <span className="shop-item-name">{item.name}</span>
                  {state === 'equipped' && (
                    <button type="button" className="button button--ghost button--small" disabled>
                      Wearing
                    </button>
                  )}
                  {state === 'owned' && (
                    <button
                      type="button"
                      className="button button--secondary button--small"
                      disabled={busy}
                      onClick={() => onEquip(slot, item.id)}
                    >
                      Wear
                    </button>
                  )}
                  {state === 'can-buy' && (
                    <button
                      type="button"
                      className="button button--primary button--small"
                      disabled={busy}
                      onClick={() => onBuy(item.id)}
                    >
                      Buy for {item.price} coins
                    </button>
                  )}
                  {state === 'need-more' && (
                    <button type="button" className="button button--ghost button--small" disabled>
                      {item.price} coins
                    </button>
                  )}
                  {state === 'need-more' && (
                    <small className="muted num">{item.price - balance} more to go</small>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      <button type="button" className="button button--primary" onClick={() => ref.current?.close()}>
        Close
      </button>
    </dialog>
  )
}
