import type { Avatar, ClassAvatar } from '@/lib/avatars'
import type { ReefPlacement } from '@/lib/reef'

/** What the world needs at boot. Changing any of it but `live` restarts the world. */
export type ReefWorldData = {
  /** Where things start; later changes arrive as `world-live` events. */
  live: WorldLive
  water: string
  classmates: ClassAvatar[]
  /** Fewer layers and effects, for slow devices. */
  lowDetail: boolean
  /** A student swims their own fish; a teacher steers an invisible camera (and can run the tour). */
  mode: 'student' | 'teacher'
  /** Show classmates' first names over their fish (the teacher can turn this off). */
  nameTags: boolean
}

/** What changes while the world is open (sent as the `world-live` event, no restart). */
export type WorldLive = {
  items: ReefPlacement[]
  /** Plots to light up as places the chosen building can go. */
  highlightPlots: string[]
  /** True while a free decor or creature is being placed: the next tap on the sea picks the spot. */
  pickSpot: boolean
  selectedId: string | null
  /** The student's own fish; a new look swaps the swimmer's texture in place. */
  avatar: Avatar | null
}
