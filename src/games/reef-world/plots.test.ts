import { describe, expect, it } from 'vitest'
import { canPlaceDecor, freePlotsFor, ownerLabel, plotLabel } from '@/games/reef-world/plots'
import { reefCatalogItem } from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'
import { PLOTS, WORLD_WIDTH } from '@/lib/reefWorld'

const placement = (over: Partial<ReefPlacement>): ReefPlacement => ({
  id: 'p1',
  itemId: 'bench',
  x: 0,
  y: 0,
  level: 1,
  addedBy: 'Maya Chen',
  mine: false,
  spent: 25,
  plotId: null,
  changedAt: '',
  cheers: 0,
  cheeredToday: false,
  ...over,
})

describe('freePlotsFor', () => {
  const library = reefCatalogItem('library')! // medium
  it('lists only plots of the right size', () => {
    const plots = freePlotsFor(library, [])
    expect(plots.length).toBeGreaterThan(0)
    expect(plots.every((p) => p.size === 'medium')).toBe(true)
  })

  it('leaves out plots that already have a building', () => {
    const taken = PLOTS.find((p) => p.size === 'medium')!
    const plots = freePlotsFor(library, [placement({ plotId: taken.id })])
    expect(plots.map((p) => p.id)).not.toContain(taken.id)
    expect(plots).toHaveLength(freePlotsFor(library, []).length - 1)
  })

  it('has no plots for free decor, creatures and water', () => {
    expect(freePlotsFor(reefCatalogItem('starfish')!, [])).toEqual([])
    expect(freePlotsFor(reefCatalogItem('sunlit')!, [])).toEqual([])
  })
})

describe('canPlaceDecor', () => {
  const starfish = reefCatalogItem('starfish')!
  const plot = PLOTS.find((p) => p.size === 'large')!
  it('accepts open water inside the world', () => {
    expect(canPlaceDecor({ x: 3000, y: 1500 }, starfish, [])).toBe(true)
  })
  it('rejects spots outside the world', () => {
    expect(canPlaceDecor({ x: -5, y: 100 }, starfish, [])).toBe(false)
    expect(canPlaceDecor({ x: WORLD_WIDTH + 1, y: 100 }, starfish, [])).toBe(false)
  })
  it('rejects spots on a building, but not beside it', () => {
    const building = placement({
      itemId: 'basketball-court',
      x: plot.x,
      y: plot.y,
      plotId: plot.id,
    })
    expect(canPlaceDecor({ x: plot.x + 50, y: plot.y }, starfish, [building])).toBe(false)
    expect(canPlaceDecor({ x: plot.x + 400, y: plot.y }, starfish, [building])).toBe(true)
  })
})

describe('labels', () => {
  it('says who put a thing there, including students who left', () => {
    expect(ownerLabel(placement({ mine: true }))).toBe('you')
    expect(ownerLabel(placement({}))).toBe('Maya Chen')
    expect(ownerLabel(placement({ addedBy: null }))).toBe('a student who left')
  })
  it('names a plot by district, size and number', () => {
    expect(plotLabel(PLOTS.find((p) => p.id === 'sports-cove-1')!)).toBe(
      'Sports Cove, large plot 1',
    )
  })
})
