import { describe, expect, it } from 'vitest'
import { REEF_CATALOG, reefCatalogItem } from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'
import {
  anySpot,
  placeItemFor,
  placingInstruction,
  plotChoice,
  selectionOf,
} from '@/lib/reefPlacing'
import type { Plot } from '@/lib/reefWorld'

const decor = REEF_CATALOG.find((i) => !i.size && i.kind !== 'water')!
const building = REEF_CATALOG.find((i) => i.size)!
const placement = (id: string, itemId: string) => ({ id, itemId }) as ReefPlacement

describe('reefPlacing', () => {
  it('knows what is being put down in each mode', () => {
    expect(placeItemFor({ kind: 'look' })).toBeNull()
    expect(placeItemFor({ kind: 'place', item: decor })).toBe(decor)
    expect(placeItemFor({ kind: 'starter', item: building })).toBe(building)
    expect(placeItemFor({ kind: 'move', item: placement('p', decor.id) })).toBe(
      reefCatalogItem(decor.id),
    )
  })

  it('keeps the chosen plot while it is free, else picks the first', () => {
    const plots = [{ id: 'a' }, { id: 'b' }] as Plot[]
    expect(plotChoice(plots, 'b')).toBe('b')
    expect(plotChoice(plots, 'gone')).toBe('a')
    expect(plotChoice([], 'b')).toBe('')
  })

  it('says what to do next for decor, buildings and moves', () => {
    const thing = decor.name.toLowerCase()
    const base = { freePlots: 0, exploring: false, moving: false }
    expect(placingInstruction({ ...base, item: null })).toBeNull()
    expect(placingInstruction({ ...base, item: decor })).toBe(
      `Tap the reef where the ${thing} goes.`,
    )
    expect(placingInstruction({ ...base, item: decor, exploring: true, moving: true })).toBe(
      `Tap the sea where the ${thing} should go.`,
    )
    expect(placingInstruction({ ...base, item: building })).toMatch(/plot is taken/)
    expect(placingInstruction({ ...base, item: building, freePlots: 2 })).toMatch(/Choose a plot/)
    expect(placingInstruction({ ...base, item: building, freePlots: 2, exploring: true })).toMatch(
      /Tap a glowing plot/,
    )
  })

  it('picks a spot inside the picture', () => {
    const low = anySpot(() => 0)
    const high = anySpot(() => 1)
    expect(low.x).toBeLessThan(high.x)
    expect(low.y).toBeLessThan(high.y)
  })

  it('pairs the selected placement with its catalogue item', () => {
    const items = [placement('p1', decor.id), placement('p2', 'no-such-item')]
    expect(selectionOf(items, 'p1')?.selectedItem).toBe(reefCatalogItem(decor.id))
    expect(selectionOf(items, 'p2')).toBeNull()
    expect(selectionOf(items, null)).toBeNull()
  })
})
