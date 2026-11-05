import { describe, expect, it } from 'vitest'
import { COSMETICS, COSMETIC_SLOTS, cosmeticLook, shopState } from '@/lib/cosmetics'
import type { Cosmetic } from '@/lib/cosmetics'

// context/game-design.md §12. buy_cosmetic() charges the database's prices; this catalogue mirrors them.
describe('cosmetics catalogue', () => {
  it('has about 10 items with fixed, visible whole-coin prices and nothing random', () => {
    expect(COSMETICS).toHaveLength(10)
    expect(new Set(COSMETICS.map((c) => c.id)).size).toBe(10)
    for (const item of COSMETICS) {
      expect(Number.isInteger(item.price) && item.price >= 40 && item.price <= 120, item.id).toBe(
        true,
      )
      // No rarity, odds, stock, or end dates.
      expect(Object.keys(item).sort()).toEqual(['game', 'id', 'look', 'name', 'price', 'slot'])
    }
  })

  it('puts every item in a known slot for its game, and every slot has items', () => {
    for (const item of COSMETICS) {
      const slot = COSMETIC_SLOTS.find((s) => s.slot === item.slot)
      expect(slot, item.id).toBeDefined()
      expect(slot!.game).toBe(item.game)
    }
    for (const slot of COSMETIC_SLOTS) {
      expect(
        COSMETICS.some((c) => c.slot === slot.slot),
        slot.slot,
      ).toBe(true)
    }
  })

  it('matches the prices the database charges (the cosmetics migration seed)', () => {
    const migrations = import.meta.glob('/supabase/migrations/*_cosmetics_shop.sql', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>
    const sql = Object.values(migrations)[0]
    expect(sql).toBeDefined()
    const seeded = [...sql.matchAll(/\('([a-z-]+)', '([a-z-]+)', '([^']+)', (\d+)\)/g)].map(
      ([, id, slot, name, price]) => ({ id, slot, name, price: Number(price) }),
    )
    expect(seeded).toEqual(
      COSMETICS.map(({ id, slot, name, price }) => ({ id, slot, name, price })),
    )
  })
})

describe('cosmeticLook', () => {
  const sunset = COSMETICS.find((c) => c.id === 'shell-sunset')!
  it('is null (the classic look) when nothing is equipped for the slot', () => {
    expect(cosmeticLook(undefined, 'reef-shell')).toBeNull()
    expect(cosmeticLook({}, 'reef-shell')).toBeNull()
  })
  it("returns the equipped item's look", () => {
    expect(cosmeticLook({ 'reef-shell': 'shell-sunset' }, 'reef-shell')).toEqual(sunset.look)
  })
  it('ignores unknown ids and items from another slot', () => {
    expect(cosmeticLook({ 'reef-shell': 'nope' }, 'reef-shell')).toBeNull()
    expect(cosmeticLook({ 'reef-shell': 'hull-gold' }, 'reef-shell')).toBeNull()
  })
})

describe('shopState', () => {
  const item = { id: 'sail-striped', price: 50, slot: 'boat-sail' } as Cosmetic
  const state = (owned: string[], equipped: Record<string, string>, balance: number) =>
    shopState(item, { owned: new Set(owned), equipped, balance })

  it('is equipped, owned, or buyable', () => {
    expect(state(['sail-striped'], { 'boat-sail': 'sail-striped' }, 0)).toBe('equipped')
    expect(state(['sail-striped'], {}, 0)).toBe('owned')
    expect(state([], {}, 50)).toBe('can-buy') // exactly enough
    expect(state([], {}, 49)).toBe('need-more')
  })
})
