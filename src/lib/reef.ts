// The class reef (game-design §11): 12 items unlock as the class's average stars per student
// grows. The server decides (class_reef_average, reef_items_for); this mirrors it for the page.

export const REEF_ITEMS = [
  'Seagrass',
  'Brain coral',
  'Clownfish',
  'Starfish',
  'Staghorn coral',
  'Blue tang',
  'Kelp',
  'Sea fan',
  'Seahorse',
  'School of minnows',
  'Octopus',
  'Sea turtle',
] as const

/** Average stars per student at which each item unlocks (same order as REEF_ITEMS). */
export const REEF_THRESHOLDS = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15] as const

/** How many items an average unlocks. */
export function reefItemsFor(average: number): number {
  return REEF_THRESHOLDS.filter((t) => average >= t).length
}

/** The next item and the average it needs, or null when the reef is complete. */
export function nextReefItem(unlocked: number): { name: string; at: number } | null {
  return unlocked < REEF_ITEMS.length
    ? { name: REEF_ITEMS[unlocked], at: REEF_THRESHOLDS[unlocked] }
    : null
}
