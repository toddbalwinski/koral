// The class reef (game-design §11). Class stars unlock items (class_reef_average, reef_items_for
// on the server); students spend their own coins to put them on the reef (buy_reef_item etc. in
// the reef shop migration). This mirrors the server's numbers for the page.

/** Average stars per student at which each reef unlock happens (12 in all). */
export const REEF_THRESHOLDS = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15] as const

export type ReefKind = 'creature' | 'decor' | 'water'

export type ReefCatalogItem = {
  id: string
  kind: ReefKind
  name: string
  price: number
  /** How many class unlocks it needs (classes.reef_unlocked). */
  unlock: number
}

// Same rows, same order, as the reef shop migration's seed (a test checks).
export const REEF_CATALOG: ReefCatalogItem[] = [
  { id: 'seagrass', kind: 'creature', name: 'Seagrass', price: 15, unlock: 1 },
  { id: 'brain-coral', kind: 'creature', name: 'Brain coral', price: 20, unlock: 2 },
  { id: 'clownfish', kind: 'creature', name: 'Clownfish', price: 25, unlock: 3 },
  { id: 'starfish', kind: 'creature', name: 'Starfish', price: 25, unlock: 4 },
  { id: 'staghorn-coral', kind: 'creature', name: 'Staghorn coral', price: 30, unlock: 5 },
  { id: 'blue-tang', kind: 'creature', name: 'Blue tang', price: 35, unlock: 6 },
  { id: 'kelp', kind: 'creature', name: 'Kelp', price: 35, unlock: 7 },
  { id: 'sea-fan', kind: 'creature', name: 'Sea fan', price: 40, unlock: 8 },
  { id: 'seahorse', kind: 'creature', name: 'Seahorse', price: 45, unlock: 9 },
  { id: 'minnows', kind: 'creature', name: 'School of minnows', price: 50, unlock: 10 },
  { id: 'octopus', kind: 'creature', name: 'Octopus', price: 60, unlock: 11 },
  { id: 'sea-turtle', kind: 'creature', name: 'Sea turtle', price: 70, unlock: 12 },
  { id: 'treasure-chest', kind: 'decor', name: 'Treasure chest', price: 30, unlock: 0 },
  { id: 'sandcastle', kind: 'decor', name: 'Sandcastle', price: 45, unlock: 3 },
  { id: 'shipwreck', kind: 'decor', name: 'Shipwreck', price: 80, unlock: 6 },
  { id: 'sunlit', kind: 'water', name: 'Sunlit shallows', price: 60, unlock: 2 },
  { id: 'twilight', kind: 'water', name: 'Twilight', price: 80, unlock: 5 },
  { id: 'glow-night', kind: 'water', name: 'Glowing night', price: 100, unlock: 9 },
]

export const reefCatalogItem = (id: string) => REEF_CATALOG.find((i) => i.id === id)

/** Limits buy_reef_item enforces on placed things (water doesn't count). */
export const REEF_PER_STUDENT = 6
export const REEF_PER_CLASS = 40
export const REEF_MAX_LEVEL = 3

/** How many unlocks an average earns. */
export function reefItemsFor(average: number): number {
  return REEF_THRESHOLDS.filter((t) => average >= t).length
}

/** Upgrading from `level` costs the item's price times the level (25 → 25, then 50). */
export function upgradeCost(item: ReefCatalogItem, level: number): number | null {
  return level >= REEF_MAX_LEVEL || item.kind === 'water' ? null : item.price * level
}

/** The next unlock: the average it needs and what it opens, or null when everything is open. */
export function nextUnlock(unlocked: number): { at: number; items: string[] } | null {
  if (unlocked >= REEF_THRESHOLDS.length) return null
  return {
    at: REEF_THRESHOLDS[unlocked],
    items: REEF_CATALOG.filter((i) => i.unlock === unlocked + 1).map((i) => i.name),
  }
}

/** One thing on a class's reef, from class_reef_items(). Water has no position. */
export type ReefPlacement = {
  id: string
  itemId: string
  x: number | null
  y: number | null
  level: number
  addedBy: string | null
  mine: boolean
  spent: number
}

/** The water in use: the newest water bought, or the classic deep blue. */
export function reefWater(items: readonly ReefPlacement[]): string {
  return items.filter((i) => i.x === null).at(-1)?.itemId ?? 'deep'
}

/** "Next unlock at 2 stars per student: Starfish." */
export function nextUnlockText(unlocked: number, average: number): string {
  const next = nextUnlock(unlocked)
  if (!next) return 'Everything in the reef shop is unlocked!'
  return `Next unlock when the class averages ${next.at} ${next.at === 1 ? 'star' : 'stars'} per student (now ${average}): ${next.items.join(', ')}.`
}

/** The reef picture's size, in the units positions are stored in. */
export const REEF_WIDTH = 400
export const REEF_HEIGHT = 200

/** Turns a pointer position on the scene into reef coordinates. */
export function reefPoint(svg: SVGSVGElement, clientX: number, clientY: number) {
  const box = svg.getBoundingClientRect()
  return {
    x: Math.round(
      Math.min(REEF_WIDTH - 10, Math.max(10, ((clientX - box.left) / box.width) * REEF_WIDTH)),
    ),
    y: Math.round(
      Math.min(REEF_HEIGHT - 10, Math.max(10, ((clientY - box.top) / box.height) * REEF_HEIGHT)),
    ),
  }
}
