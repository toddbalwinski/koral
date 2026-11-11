import type { Avatar, ClassAvatar } from '@/lib/avatars'
import type { ReefPlacement } from '@/lib/reef'

/** What the world needs at boot. Changing any of it but `live` restarts the world. */
export type ReefWorldData = {
  /** Where things start; later changes arrive as `world-live` events. */
  live: WorldLive
  water: string
  avatar: Avatar | null
  classmates: ClassAvatar[]
  /** Fewer layers and effects, for slow devices. */
  lowDetail: boolean
}

/** What changes while the world is open (sent as the `world-live` event, no restart). */
export type WorldLive = {
  items: ReefPlacement[]
  /** Plots to light up as places the chosen building can go. */
  highlightPlots: string[]
  /** True while a free decor or creature is being placed: the next tap on the sea picks the spot. */
  pickSpot: boolean
  selectedId: string | null
}
