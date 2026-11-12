import { ARTS } from '@/games/reef-world/buildings/arts'
import { CAFE } from '@/games/reef-world/buildings/cafe'
import { SPORTS } from '@/games/reef-world/buildings/sports'
import { WELLNESS } from '@/games/reef-world/buildings/wellness'
import type { BuildingArt } from '@/games/reef-world/buildings/kit'

export type { BuildingArt, Level } from '@/games/reef-world/buildings/kit'

/** Drawn buildings by catalogue id. Tasks 11-12 add the rest. */
export const BUILDINGS: Record<string, BuildingArt> = { ...SPORTS, ...WELLNESS, ...ARTS, ...CAFE }

/**
 * Buildings whose art is still to come (they show as a labelled tile meanwhile). A test makes every
 * building either drawn or listed here, so none slips through; this list ends up empty.
 */
export const PENDING_ART: string[] = [
  'bench',
  'bubble-fountain',
  'library',
  'arcade',
  'lighthouse',
  'treasure-vault',
  'hammock',
  'kelp-treehouse',
  'observatory',
]
