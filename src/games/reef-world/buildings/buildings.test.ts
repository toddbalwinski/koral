import { describe, expect, it } from 'vitest'
import { BUILDINGS } from '@/games/reef-world/buildings'
import { REEF_CATALOG } from '@/lib/reef'

describe('building art registry', () => {
  it('only has art for real catalogue items, drawn for the size the catalogue says', () => {
    for (const [id, art] of Object.entries(BUILDINGS)) {
      const item = REEF_CATALOG.find((i) => i.id === id)
      expect(item, id).toBeDefined()
      expect(art.size, id).toBe(item!.size)
    }
  })

  it('has art for everything that can be placed (all but water)', () => {
    for (const item of REEF_CATALOG.filter((i) => i.kind !== 'water')) {
      expect(BUILDINGS[item.id], item.id).toBeDefined()
    }
  })
})
