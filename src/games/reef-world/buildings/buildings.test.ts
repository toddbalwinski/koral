import { describe, expect, it } from 'vitest'
import { BUILDINGS, PENDING_ART } from '@/games/reef-world/buildings'
import { REEF_CATALOG } from '@/lib/reef'

const sized = REEF_CATALOG.filter((i) => i.size !== null)

describe('building art registry', () => {
  it('only has art for real catalogue items, drawn for the size the catalogue says', () => {
    for (const [id, art] of Object.entries(BUILDINGS)) {
      const item = REEF_CATALOG.find((i) => i.id === id)
      expect(item, id).toBeDefined()
      expect(art.size, id).toBe(item!.size)
    }
  })

  it('has art, or a note that it is still to come, for every building', () => {
    for (const item of sized) {
      const drawn = item.id in BUILDINGS
      const pending = PENDING_ART.includes(item.id)
      expect(
        drawn !== pending,
        `${item.id} must be in exactly one of BUILDINGS and PENDING_ART`,
      ).toBe(true)
    }
  })

  it('lists no pending art that is not a building', () => {
    for (const id of PENDING_ART)
      expect(
        sized.map((i) => i.id),
        id,
      ).toContain(id)
  })

  it('has the Sports Cove and Wellness Grotto buildings drawn', () => {
    for (const id of [
      'basketball-court',
      'swim-lanes',
      'skate-ramp',
      'yoga-studio',
      'bubble-spa',
      'meditation-garden',
      'beach-ball',
      'lantern',
    ]) {
      expect(BUILDINGS[id], id).toBeDefined()
    }
  })
})
