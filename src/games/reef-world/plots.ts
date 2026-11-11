import { reefCatalogItem } from '@/lib/reef'
import type { ReefCatalogItem, ReefPlacement } from '@/lib/reef'
import { PLOTS, PLOT_FOOTPRINT, WORLD_HEIGHT, WORLD_WIDTH, districtById } from '@/lib/reefWorld'
import type { Plot } from '@/lib/reefWorld'

// Where things can go. Pure rules (no Phaser), shared by the world and the accessible list.

/** The plots a building could be bought onto: its size, with nobody's building on them. */
export function freePlotsFor(item: ReefCatalogItem, placed: readonly ReefPlacement[]): Plot[] {
  if (!item.size) return []
  const taken = new Set(placed.map((p) => p.plotId))
  return PLOTS.filter((p) => p.size === item.size && !taken.has(p.id))
}

/** Free decor and creatures go anywhere in the world that no building covers. */
export function canPlaceDecor(
  spot: { x: number; y: number },
  _item: ReefCatalogItem,
  placed: readonly ReefPlacement[],
): boolean {
  if (spot.x < 0 || spot.x > WORLD_WIDTH || spot.y < 0 || spot.y > WORLD_HEIGHT) return false
  return !placed.some((p) => {
    const plot = PLOTS.find((q) => q.id === p.plotId)
    if (!plot) return false
    const half = PLOT_FOOTPRINT[plot.size] / 2
    return Math.abs(spot.x - plot.x) < half && Math.abs(spot.y - plot.y) < half
  })
}

/** Who a thing belongs to, for its card. Students who left (owner gone) leave their things behind. */
export function ownerLabel(p: ReefPlacement): string {
  return p.mine ? 'you' : (p.addedBy ?? 'a student who left')
}

/** "Sports Cove, large plot 1". */
export function plotLabel(p: Plot): string {
  return `${districtById(p.district).name}, ${p.size} plot ${p.id.slice(p.district.length + 1)}`
}

/** The catalogue entry for a placed thing (undefined for an unknown id). */
export const itemOf = (p: ReefPlacement) => reefCatalogItem(p.itemId)
