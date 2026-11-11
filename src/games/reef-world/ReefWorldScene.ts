import { Scene } from 'phaser'
import type { Avatar, ClassAvatar } from '@/lib/avatars'
import type { ReefPlacement } from '@/lib/reef'
import { createLayers } from '@/games/reef-world/layers'
import type { Layers } from '@/games/reef-world/layers'
import { WORLD_HEIGHT, WORLD_WIDTH } from '@/lib/reefWorld'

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

/** The reef world: a big sea you look at through a camera. The sea, sand, ridges and light, centred on Home. */
export class ReefWorldScene extends Scene {
  static readonly KEY = 'reef-world'

  private world!: ReefWorldData
  private layers!: Layers

  constructor() {
    super(ReefWorldScene.KEY)
  }

  init(data: ReefWorldData) {
    this.world = data
  }

  create() {
    this.layers = createLayers(this, this.world.water, this.world.lowDetail)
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

  update(time: number) {
    const cam = this.cameras.main
    this.layers.update(cam.scrollX, cam.scrollY, time)
  }
}
