import { Scene } from 'phaser'
import type { GameObjects } from 'phaser'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import { createPlaced } from '@/games/reef-world/placed'
import type { PlacedLayer } from '@/games/reef-world/placed'
import type { ReefWorldData, WorldLive } from '@/games/reef-world/types'
import { ambientBudget, createAmbient } from '@/games/reef-world/ambient'
import type { AmbientField } from '@/games/reef-world/ambient'
import { drawFishTexture } from '@/games/reef-world/fish'
import { DEFAULT_AVATAR } from '@/lib/avatars'
import { createFrameGuard } from '@/games/reef-world/frameGuard'
import { createInput } from '@/games/reef-world/input'
import type { WorldInput } from '@/games/reef-world/input'
import { autoSwimTo, cameraTarget, startFish, stepFish } from '@/games/reef-world/swim'
import { tourRoute } from '@/games/reef-world/tour'
import type { TourStop } from '@/games/reef-world/tour'
import type { FishState } from '@/games/reef-world/swim'
import { reducedMotion } from '@/games/shared/motion'
import { createLayers } from '@/games/reef-world/layers'
import type { Layers } from '@/games/reef-world/layers'
import { DISTRICTS, WORLD_HEIGHT, WORLD_WIDTH } from '@/lib/reefWorld'

export type { ReefWorldData }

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
  private placed!: PlacedLayer
  private live!: WorldLive
  private guard!: { tick(dtMs: number): void }
  private nextBubbleAt = 0
  /** A point to swim to by itself (minimap, "Take me to..."); a key press or drag cancels it. */
  private autoTarget: { x: number; y: number } | null = null
  private tour: { stops: TourStop[]; index: number; dwellUntil: number | null } | null = null
  private nextFishReport = 0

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
    const swimmerKey = drawFishTexture(this, this.world.live.avatar ?? DEFAULT_AVATAR)
    drawFishTexture(this, DEFAULT_AVATAR) // the plain fish that drift by
    this.fish = startFish(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 100)
    // The teacher has no fish of their own: the same steering moves an invisible camera point.
    const swimmerVisible = this.world.mode === 'student'
    this.fishSprite = this.add
      .image(this.fish.x, this.fish.y, swimmerKey)
      .setScale(0.8)
      .setDepth(10)
      .setVisible(swimmerVisible)
    this.bubbles = Array.from({ length: 14 }, () =>
      this.add.image(0, 0, 'bubble').setVisible(false).setDepth(9),
    )
    this.placed = createPlaced(this)
    this.live = this.world.live
    this.placed.apply(this.live)
    const stopSwimTo = onGameEvent('swim-to', (to) => {
      this.tour = null
      this.autoTarget = to
    })
    const stopTour = onGameEvent('tour', (on) => {
      this.autoTarget = null
      this.tour = on ? { stops: tourRoute(DISTRICTS), index: 0, dwellUntil: null } : null
      if (!on) emitGameEvent('tour-ended', null)
    })
    const stopPhoto = onGameEvent('photo', () => this.photo())
    const stopLive = onGameEvent('world-live', (live) => {
      this.live = live
      this.placed.apply(live)
      this.fishSprite.setTexture(drawFishTexture(this, live.avatar ?? DEFAULT_AVATAR))
    })
    // While picking a spot, a tap on the open sea chooses it instead of steering the fish.
    this.input_ = createInput(this, (spot) => {
      if (!this.live.pickSpot) return false
      emitGameEvent('spot-selected', spot)
      return true
    })
    const calm = reducedMotion()
    this.ambient = createAmbient(
      this,
      ambientBudget(this.world.lowDetail, calm),
      ambientBudget(false, false),
      this.world.classmates.map((c) => ({
        key: drawFishTexture(this, c),
        name: this.world.nameTags ? c.firstName : '',
      })),
    )
    // If the device can't keep up, drop to low detail without restarting.
    this.guard = createFrameGuard(() => {
      this.layers.simplify()
      this.ambient.setBudget(ambientBudget(true, calm))
    })
    const t = cameraTarget(this.fish)
    cam.centerOn(t.x, t.y)
    // game.destroy() ends a scene with 'destroy', not 'shutdown'; clean up on whichever comes first.
    let cleaned = false
    const cleanup = () => {
      if (cleaned) return
      cleaned = true
      this.scale.off('resize', fit)
      this.input_.destroy()
      stopLive()
      stopSwimTo()
      stopTour()
      stopPhoto()
    }
    this.events.once('shutdown', cleanup)
    this.events.once('destroy', cleanup)
  }

  /**
   * What the fish does this frame: the player's own steering always wins (and cancels any trip);
   * otherwise it follows the tour or swims to a chosen point by itself.
   */
  private steer(time: number) {
    const own = this.input_.read(this.fish)
    if (own.dx !== 0 || own.dy !== 0 || own.dash) {
      if (this.tour) {
        this.tour = null
        emitGameEvent('tour-ended', null)
      }
      this.autoTarget = null
      return own
    }
    const still = Math.hypot(this.fish.vx, this.fish.vy) < 8
    if (this.tour) {
      const stop = this.tour.stops[this.tour.index]
      if (this.tour.dwellUntil !== null) {
        if (time < this.tour.dwellUntil) return own
        this.tour.index++
        this.tour.dwellUntil = null
        if (this.tour.index >= this.tour.stops.length) {
          this.tour = null
          emitGameEvent('tour-ended', null)
        }
        return own
      }
      const intent = autoSwimTo(this.fish, stop)
      if (intent.dx === 0 && intent.dy === 0 && still) {
        this.tour.dwellUntil = time + stop.dwellMs
        emitGameEvent('tour-stop', { name: stop.name })
      }
      return intent
    }
    if (this.autoTarget) {
      const intent = autoSwimTo(this.fish, this.autoTarget)
      if (intent.dx === 0 && intent.dy === 0 && still) this.autoTarget = null
      return intent
    }
    return own
  }

  /** A PNG of what the camera shows right now, sent back as a data URL. */
  private photo() {
    this.game.renderer.snapshot((image) => {
      if (image instanceof HTMLImageElement) emitGameEvent('photo-taken', image.src)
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
    this.fish = stepFish(this.fish, this.steer(time), Math.min(delta, 50))
    this.fishSprite.setPosition(this.fish.x, this.fish.y).setFlipX(this.fish.facing === -1)
    if (time > this.nextFishReport) {
      emitGameEvent('fish-moved', { x: Math.round(this.fish.x), y: Math.round(this.fish.y) })
      this.nextFishReport = time + 200
    }
    if (
      this.fishSprite.visible &&
      this.fish.dashMs > 0 &&
      time > this.nextBubbleAt &&
      !reducedMotion()
    ) {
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
    const view = {
      x: cam.worldView.x,
      y: cam.worldView.y,
      w: cam.worldView.width,
      h: cam.worldView.height,
    }
    this.ambient.update(view, time, delta)
    this.placed.update(view, time)
    this.guard.tick(delta)
  }
}
