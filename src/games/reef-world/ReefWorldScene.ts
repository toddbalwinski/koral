import { Scene } from 'phaser'
import type { Avatar, ClassAvatar } from '@/lib/avatars'
import type { ReefPlacement } from '@/lib/reef'
import { DISTRICTS, WORLD_HEIGHT, WORLD_WIDTH, districtById } from '@/lib/reefWorld'

/** Everything the world needs to draw itself; the React page owns the data. */
export type ReefWorldData = {
  items: ReefPlacement[]
  water: string
  avatar: Avatar | null
  classmates: ClassAvatar[]
  /** Fewer layers and effects, for slow devices. */
  lowDetail: boolean
}

/** How much of the world a screen shows across at zoom 1 (the camera zooms to fit this). */
const VIEW_WIDTH = 1800

/** The reef world: a big sea you look at through a camera. Task 4: just the sea, centred on Home. */
export class ReefWorldScene extends Scene {
  static readonly KEY = 'reef-world'

  constructor() {
    super(ReefWorldScene.KEY)
  }

  create() {
    // A sea that darkens with depth, behind everything.
    const sea = this.add.graphics()
    const home = districtById('home').palette
    sea.fillGradientStyle(home.top, home.top, home.bottom, home.bottom, 1)
    sea.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
    // Each district's ground, so the map already has places.
    for (const d of DISTRICTS) {
      sea.fillStyle(d.palette.ground, 1)
      sea.fillRect(d.x, d.y + d.h - 90, d.w, 90)
    }
    const cam = this.cameras.main
    cam.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
    const fit = () => {
      cam.setZoom(Math.max(this.scale.width / VIEW_WIDTH, this.scale.height / WORLD_HEIGHT))
      cam.centerOn(WORLD_WIDTH / 2, WORLD_HEIGHT / 2)
    }
    fit()
    this.scale.on('resize', fit)
    this.events.once('shutdown', () => this.scale.off('resize', fit))
  }
}
