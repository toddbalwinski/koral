import { REEF_HEIGHT, REEF_WIDTH, pictureToWorld, reefCatalogItem } from '@/lib/reef'
import type { ReefCatalogItem, ReefPlacement } from '@/lib/reef'
import type { Plot } from '@/lib/reefWorld'

/** What the reef page is doing: looking, or putting something on the reef. */
export type ReefMode =
  | { kind: 'look' }
  | { kind: 'place'; item: ReefCatalogItem }
  | { kind: 'move'; item: ReefPlacement }
  /** The free starter building, put on a plot without coins. */
  | { kind: 'starter'; item: ReefCatalogItem }

/** The catalogue item being put down (bought, moved or the starter), or null while looking. */
export function placeItemFor(mode: ReefMode): ReefCatalogItem | null {
  if (mode.kind === 'place' || mode.kind === 'starter') return mode.item
  if (mode.kind === 'move') return reefCatalogItem(mode.item.itemId) ?? null
  return null
}

/** The plot in the picker: the one chosen while it's still free, else the first free one. */
export function plotChoice(freePlots: readonly Plot[], chosen: string): string {
  return freePlots.some((p) => p.id === chosen) ? chosen : (freePlots[0]?.id ?? '')
}

/** What to do next while putting an item down, or null while looking. */
export function placingInstruction({
  item,
  freePlots,
  exploring,
  moving,
}: {
  item: ReefCatalogItem | null
  /** Free plots for a building (ignored for decor). */
  freePlots: number
  /** In the reef world rather than the picture. */
  exploring: boolean
  moving: boolean
}): string | null {
  if (!item) return null
  const thing = item.name.toLowerCase()
  if (item.size != null) {
    if (freePlots === 0) {
      return `Every ${item.size} plot is taken, so the ${thing} has nowhere to go yet.`
    }
    return exploring
      ? `Tap a glowing plot for the ${thing}, or choose one below.`
      : `Choose a plot for the ${thing} below. Explore the reef world to see where it goes.`
  }
  const where = moving ? 'should go' : 'goes'
  return exploring
    ? `Tap the sea where the ${thing} ${where}.`
    : `Tap the reef where the ${thing} ${where}.`
}

/** A spot for "Pick a spot for me": anywhere above the sand's edge, away from the sides. */
export function anySpot(random: () => number = Math.random): { x: number; y: number } {
  return pictureToWorld(
    30 + Math.round(random() * (REEF_WIDTH - 60)),
    40 + Math.round(random() * (REEF_HEIGHT - 70)),
  )
}

/** The selected placement and its catalogue item, when both exist. */
export function selectionOf(
  items: readonly ReefPlacement[],
  selectedId: string | null,
): { selected: ReefPlacement; selectedItem: ReefCatalogItem } | null {
  const selected = items.find((i) => i.id === selectedId)
  const selectedItem = selected && reefCatalogItem(selected.itemId)
  return selected && selectedItem ? { selected, selectedItem } : null
}
