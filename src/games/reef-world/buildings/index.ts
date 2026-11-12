import { ARTS } from '@/games/reef-world/buildings/arts'
import { CAFE } from '@/games/reef-world/buildings/cafe'
import { CREATURES } from '@/games/reef-world/buildings/creatures'
import { MISC } from '@/games/reef-world/buildings/misc'
import { SPORTS } from '@/games/reef-world/buildings/sports'
import { WELLNESS } from '@/games/reef-world/buildings/wellness'
import type { BuildingArt } from '@/games/reef-world/buildings/kit'

export type { BuildingArt, Level } from '@/games/reef-world/buildings/kit'

/** Art for every placeable catalogue item, by id (a test keeps this complete). */
export const BUILDINGS: Record<string, BuildingArt> = {
  ...SPORTS,
  ...WELLNESS,
  ...ARTS,
  ...CAFE,
  ...MISC,
  ...CREATURES,
}
