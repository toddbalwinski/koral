import { Scene } from 'phaser'
import type { GameObjects } from 'phaser'
import type { Avatar, ClassAvatar } from '@/lib/avatars'
import type { ReefPlacement } from '@/lib/reef'
import { ambientBudget, createAmbient } from '@/games/reef-world/ambient'
import type { AmbientField } from '@/games/reef-world/ambient'
import { drawFishTexture } from '@/games/reef-world/fish'
import { DEFAULT_AVATAR } from '@/lib/avatars'
import { createFrameGuard } from '@/games/reef-world/frameGuard'
import { createInput } from '@/games/reef-world/input'
import type { WorldInput } from '@/games/reef-world/input'
import { cameraTarget, startFish, stepFish } from '@/games/reef-world/swim'
import type { FishState } from '@/games/reef-world/swim'
import { reducedMotion } from '@/games/shared/motion'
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
/** Following the fish is this much closer than the whole-map fit. */
const FOLLOW_ZOOM = 1.6

/** The reef world: a big sea you look at through a camera. The sea, sand, ridges and light, centred on Home. */
export class ReefWorldScene extends Scene {
  static readonly KEY = 'reef-world'

  private world!: ReefWorldData
  private layers!: Layers
  private fish!: FishState
  private fishSprite!: GameObjects.Image
  private input_!: WorldInput
  private fitZoom = 1
  private bubbles: GameObjects.Image[] = []
  private ambient!: AmbientField
  private guard!: { tick(dtMs: number): void }
  private nextBubbleAt = 0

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
      this.fitZoom = Math.max(this.scale.width / VIEW_WIDTH, this.scale.height / WORLD_HEIGHT)
      cam.setZoom(this.fitZoom * FOLLOW_ZOOM)
    }
    fit()
    this.scale.on('resize', fit)

    // The swimmer wears the student's own look (a plain default until they make one).
    const swimmerKey = drawFishTexture(this, this.world.avatar ?? DEFAULT_AVATAR)
    drawFishTexture(this, DEFAULT_AVATAR) // the plain fish that drift by
    this.fish = startFish(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 100)
    this.fishSprite = this.add
      .image(this.fish.x, this.fish.y, swimmerKey)
      .setScale(0.8)
      .setDepth(10)
    this.bubbles = Array.from({ length: 14 }, () =>
      this.add.image(0, 0, 'bubble').setVisible(false).setDepth(9),
    )
    this.input_ = createInput(this)
    const calm = reducedMotion()
    this.ambient = createAmbient(
      this,
      ambientBudget(this.world.lowDetail, calm),
      ambientBudget(false, false),
      this.world.classmates.map((c) => ({ key: drawFishTexture(this, c), name: c.firstName })),
    )
    // If the device can't keep up, drop to low detail without restarting.
    this.guard = createFrameGuard(() => {
      this.layers.simplify()
      this.ambient.setBudget(ambientBudget(true, calm))
    })
    const t = cameraTarget(this.fish)
    cam.centerOn(t.x, t.y)
    this.events.once('shutdown', () => {
      this.scale.off('resize', fit)
      this.input_.destroy()
    })
  }

  /** A bubble from the tail, rising and fading; reused from a fixed pool (no particle emitters). */
  private trail() {
    const bubble = this.bubbles.find((b) => !b.visible)
    if (!bubble) return
    bubble
      .setPosition(
        this.fish.x - this.fish.facing * 34,
        this.fish.y + Math.round(Math.random() * 16 - 8),
      )
      .setScale(0.5 + Math.random() * 0.5)
      .setAlpha(0.8)
      .setVisible(true)
    this.tweens.add({
      targets: bubble,
      y: bubble.y - 90,
      alpha: 0,
      duration: 700,
      onComplete: () => bubble.setVisible(false),
    })
  }

  update(time: number, delta: number) {
    // Cap the step so a hiccup (or a hidden tab) doesn't fling the fish across the sea.
    this.fish = stepFish(this.fish, this.input_.read(this.fish), Math.min(delta, 50))
    this.fishSprite.setPosition(this.fish.x, this.fish.y).setFlipX(this.fish.facing === -1)
    if (this.fish.dashMs > 0 && time > this.nextBubbleAt && !reducedMotion()) {
      this.trail()
      this.nextBubbleAt = time + 45
    }
    // The camera eases toward where the fish is heading. No shake.
    const cam = this.cameras.main
    const t = cameraTarget(this.fish)
    const ease = 1 - Math.exp(-delta / 180)
    cam.setZoom(cam.zoom + (this.fitZoom * FOLLOW_ZOOM * t.zoom - cam.zoom) * ease)
    cam.centerOn(
      cam.midPoint.x + (t.x - cam.midPoint.x) * ease,
      cam.midPoint.y + (t.y - cam.midPoint.y) * ease,
    )
    this.layers.update(cam.scrollX, cam.scrollY, time)
    this.ambient.update(
      { x: cam.worldView.x, y: cam.worldView.y, w: cam.worldView.width, h: cam.worldView.height },
      time,
      delta,
    )
    this.guard.tick(delta)
  }
}
