import { useEffect, useRef } from 'react'
import { GAME_TEMPLATES } from '@/games/templates'
import { COSMETICS, COSMETIC_SLOTS, shopState } from '@/lib/cosmetics'
import type { CosmeticLook, CosmeticSlot, EquippedCosmetics } from '@/lib/cosmetics'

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

/** Little color dots for an item's look, so students see what they're buying. */
function Swatch({ look }: { look: CosmeticLook | null }) {
  const colors = look ? Object.values(look).flat() : []
  return (
    <span className="shop-swatch" aria-hidden="true">
      {colors.length === 0 ? (
        <span className="shop-dot shop-dot--classic" />
      ) : (
        colors
          .slice(0, 5)
          .map((c, i) => (
            <span
              key={i}
              className="shop-dot"
              style={{ background: `#${c.toString(16).padStart(6, '0')}` }}
            />
          ))
      )}
    </span>
  )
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
        <h3>🛍️ Shop</h3>
        <span className="shop-balance">You have {balance} coins</span>
      </div>
      <p className="muted">
        Coins come from questions you get right for the first time and new stars.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {COSMETIC_SLOTS.map(({ slot, game, label }) => (
        <section key={slot} className="shop-slot">
          <h4>
            {GAME_TEMPLATES[game].icon} {GAME_TEMPLATES[game].name}: {label}
          </h4>
          <ul className="shop-items">
            <li className="shop-item">
              <Swatch look={null} />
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
                  Wearing ✓
                </button>
              )}
            </li>
            {COSMETICS.filter((c) => c.slot === slot).map((item) => {
              const state = shopState(item, { owned, equipped, balance })
              return (
                <li key={item.id} className="shop-item">
                  <Swatch look={item.look} />
                  <span className="shop-item-name">{item.name}</span>
                  {state === 'equipped' && (
                    <button type="button" className="button button--ghost button--small" disabled>
                      Wearing ✓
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
