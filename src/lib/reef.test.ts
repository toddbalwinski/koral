import { describe, expect, it } from 'vitest'
import {
  REEF_CATALOG,
  goalProgressText,
  starPercent,
  REEF_THRESHOLDS,
  nextUnlock,
  reefCatalogItem,
  reefItemsFor,
  reefWater,
  shopLabel,
  upgradeCost,
} from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'

describe('class reef', () => {
  it('unlocks at the same thresholds as the server', () => {
    expect([0, 0.49, 0.5, 1.5, 2.9, 15, 99].map(reefItemsFor)).toEqual([0, 0, 1, 3, 4, 12, 12])
    expect(REEF_THRESHOLDS).toHaveLength(12)
  })

  it('says what the next unlock opens, until everything is open', () => {
    expect(nextUnlock(0)).toEqual({
      at: 0.5,
      items: ['Seagrass', 'Bench', 'Beach ball', 'Hammock'],
    })
    expect(nextUnlock(2)).toEqual({ at: 1.5, items: ['Clownfish', 'Sandcastle', 'Kelp treehouse'] })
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
      plotId: null,
      changedAt: '',
      cheers: 0,
      cheeredToday: false,
    })
    expect(reefWater([])).toBe('deep')
    expect(reefWater([row('sunlit', null), row('kelp', 3), row('twilight', null)])).toBe('twilight')
  })

  it('matches the catalogue the database charges (the reef shop + reef world migration seeds)', () => {
    const read = (name: string) => {
      const files = import.meta.glob('/supabase/migrations/*.sql', {
        query: '?raw',
        import: 'default',
        eager: true,
      }) as Record<string, string>
      return Object.entries(files).find(([path]) => path.endsWith(name))![1]
    }
    const shop = read('_reef_shop.sql')
    const world = read('_reef_world.sql')
    const districts = Object.fromEntries(
      [
        ...world.split('update public.reef_catalog')[1].matchAll(/\('([a-z-]+)', '([a-z-]+)'\)/g),
      ].map((m) => [m[1], m[2]]),
    )
    const old = [...shop.matchAll(/\('([a-z-]+)', '([a-z]+)', '([^']+)', (\d+), (\d+)\)/g)].map(
      ([, id, kind, name, price, unlock]) => ({
        id,
        kind,
        name,
        price: Number(price),
        unlock: Number(unlock),
        size: null,
        district: districts[id],
      }),
    )
    const added = [
      ...world.matchAll(
        /\('([a-z-]+)', '([a-z]+)', '([^']+)', (\d+), (\d+), '(\w+)', '([a-z-]+)'\)/g,
      ),
    ].map(([, id, kind, name, price, unlock, size, district]) => ({
      id,
      kind,
      name,
      price: Number(price),
      unlock: Number(unlock),
      size,
      district,
    }))
    expect([...old, ...added]).toEqual(REEF_CATALOG)
  })

  it("labels a shop item's button by what stops it being bought, first reason first", () => {
    const fish = reefCatalogItem('clownfish')! // 25 coins, unlock 3
    const base = { unlocked: 3, water: 'deep', coins: 100, full: false, paused: false }
    expect(shopLabel(fish, base)).toEqual({ label: 'Buy', canBuy: true })
    expect(shopLabel(fish, { ...base, paused: true }).label).toBe('Paused')
    expect(shopLabel(fish, { ...base, unlocked: 2 }).label).toBe('Class needs 1.5 stars')
    expect(shopLabel(reefCatalogItem('seagrass')!, { ...base, unlocked: 0 }).label).toBe(
      'Class needs 0.5 stars',
    )
    expect(shopLabel(fish, { ...base, full: true }).label).toBe('Reef limit reached')
    expect(shopLabel(fish, { ...base, coins: 20 })).toEqual({ label: 'Need 5 more', canBuy: false })
    expect(shopLabel(reefCatalogItem('sunlit')!, { ...base, water: 'sunlit' }).label).toBe('In use')
  })
})

describe('class goal progress', () => {
  it('fills the bar up to 100% and says how many stars are left', () => {
    expect(starPercent(1.5, 3)).toBe(50)
    expect(starPercent(4, 3)).toBe(100)
    expect(goalProgressText(2.33, 3)).toBe('Now 2.33, 0.7 to go.')
    expect(goalProgressText(3, 3)).toBe('Reached!')
  })

  it("says time's up once the goal's day is over, unless it was reached", () => {
    const by = '2026-11-20'
    expect(goalProgressText(1.5, 2.5, by, new Date(2026, 10, 20, 23, 0))).toBe('Now 1.5, 1 to go.')
    expect(goalProgressText(1.5, 2.5, by, new Date(2026, 10, 21, 0, 1))).toBe(
      "Time's up: the class got to 1.5.",
    )
    expect(goalProgressText(2.5, 2.5, by, new Date(2026, 11, 1))).toBe('Reached!')
  })
})
