import { describe, expect, it } from 'vitest'
import {
  REEF_CATALOG,
  REEF_THRESHOLDS,
  nextUnlock,
  reefCatalogItem,
  reefItemsFor,
  reefWater,
  upgradeCost,
} from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'

describe('class reef', () => {
  it('unlocks at the same thresholds as the server', () => {
    expect([0, 0.49, 0.5, 1.5, 2.9, 15, 99].map(reefItemsFor)).toEqual([0, 0, 1, 3, 4, 12, 12])
    expect(REEF_THRESHOLDS).toHaveLength(12)
  })

  it('says what the next unlock opens, until everything is open', () => {
    expect(nextUnlock(0)).toEqual({ at: 0.5, items: ['Seagrass'] })
    expect(nextUnlock(2)).toEqual({ at: 1.5, items: ['Clownfish', 'Sandcastle'] })
    expect(nextUnlock(12)).toBeNull()
  })

  it('prices upgrades at the item price times the level, up to level 3, never water', () => {
    const fish = reefCatalogItem('clownfish')!
    expect([1, 2, 3].map((l) => upgradeCost(fish, l))).toEqual([25, 50, null])
    expect(upgradeCost(reefCatalogItem('sunlit')!, 1)).toBeNull()
  })

  it('uses the newest water bought', () => {
    const row = (itemId: string, x: number | null): ReefPlacement => ({
      id: itemId,
      itemId,
      x,
      y: x,
      level: 1,
      addedBy: null,
      mine: false,
      spent: 0,
    })
    expect(reefWater([])).toBe('deep')
    expect(reefWater([row('sunlit', null), row('kelp', 3), row('twilight', null)])).toBe('twilight')
  })

  it('matches the catalogue the database charges (the reef shop migration seed)', () => {
    const migrations = import.meta.glob('/supabase/migrations/*_reef_shop.sql', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>
    const sql = Object.values(migrations)[0]
    expect(sql).toBeDefined()
    const seeded = [...sql.matchAll(/\('([a-z-]+)', '([a-z]+)', '([^']+)', (\d+), (\d+)\)/g)].map(
      ([, id, kind, name, price, unlock]) => ({
        id,
        kind,
        name,
        price: Number(price),
        unlock: Number(unlock),
      }),
    )
    expect(seeded).toEqual(REEF_CATALOG)
  })
})
