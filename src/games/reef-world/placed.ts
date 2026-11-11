import type { GameObjects, Scene } from 'phaser'
import { emitGameEvent } from '@/games/EventBus'
import { growRect, insideRect } from '@/games/reef-world/ambient'
import type { Rect } from '@/games/reef-world/ambient'
import { buildArt } from '@/games/reef-world/art'
import { BUILDINGS } from '@/games/reef-world/buildings'
import type { WorldLive } from '@/games/reef-world/types'
import { reducedMotion } from '@/games/shared/motion'
import { PLOTS, PLOT_FOOTPRINT, WORLD_HEIGHT } from '@/lib/reefWorld'

/** Each level makes a thing this much bigger. */
const LEVEL_GROWTH = 0.12

export type PlacedLayer = {
  apply(live: WorldLive): void
  /** Runs idle animations, only for things within the camera's view plus a margin. */
  update(view: Rect, t: number): void
}

/**
 * The plots (faint pads, lit up when the chosen building can go there) and everything students have
 * placed. Tapping a lit plot or a placed thing tells React through the event bus.
 */
export function createPlaced(scene: Scene): PlacedLayer {
  const calm = reducedMotion()

  const pads = new Map<string, GameObjects.Rectangle>()
  for (const plot of PLOTS) {
    const size = PLOT_FOOTPRINT[plot.size]
    const pad = scene.add
      .rectangle(plot.x, plot.y, size, size, 0xffffff, 0.04)
      .setStrokeStyle(3, 0xffffff, 0.18)
      .setDepth(-45)
    pads.set(plot.id, pad)
  }

  const things = new Map<string, { art: GameObjects.Container; stamp: string; itemId: string }>()
  const ring = scene.add.graphics().setDepth(9)
  let pulse: { stop(): unknown } | null = null

  return {
    update(view, t) {
      const area = growRect(view, 0.2)
      for (const { art, itemId } of things.values()) {
        const idle = BUILDINGS[itemId]?.idle
        if (idle && insideRect(area, art.x, art.y)) idle(art, t, calm)
      }
    },
    apply(live) {
      // Plots: lit ones glow (a slow pulse unless motion is reduced) and can be tapped.
      pulse?.stop()
      const lit = new Set(live.highlightPlots)
      const litPads: GameObjects.Rectangle[] = []
      for (const [id, pad] of pads) {
        if (pad.input) pad.removeInteractive()
        pad.off('pointerdown')
        if (lit.has(id)) {
          pad.setFillStyle(0xfff3a0, 0.28).setStrokeStyle(6, 0xfff3a0, 0.95)
          pad
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => emitGameEvent('plot-selected', id))
          litPads.push(pad)
        } else {
          pad.setFillStyle(0xffffff, 0.04).setStrokeStyle(3, 0xffffff, 0.18)
        }
      }
      if (litPads.length && !calm) {
        pulse = scene.tweens.add({
          targets: litPads,
          alpha: { from: 1, to: 0.55 },
          duration: 700,
          yoyo: true,
          repeat: -1,
        })
      } else litPads.forEach((p) => p.setAlpha(1))

      // Placed things: add new ones, redraw changed ones, remove the gone.
      const present = new Set<string>()
      for (const p of live.items) {
        if (p.x === null || p.y === null) continue // water has no place
        present.add(p.id)
        const stamp = `${p.itemId}|${p.level}|${p.x}|${p.y}`
        const had = things.get(p.id)
        if (had?.stamp === stamp) continue
        had?.art.destroy()
        const art = buildArt(scene, p)
          .setScale(1 + (p.level - 1) * LEVEL_GROWTH)
          .setDepth((p.y / WORLD_HEIGHT) * 8)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => emitGameEvent('item-selected', p.id))
        things.set(p.id, { art, stamp, itemId: p.itemId })
      }
      for (const [id, t] of things) {
        if (present.has(id)) continue
        t.art.destroy()
        things.delete(id)
      }

      // The selected thing gets a ring.
      ring.clear()
      const chosen = live.items.find((p) => p.id === live.selectedId)
      const art = chosen && things.get(chosen.id)?.art
      if (art) {
        ring.lineStyle(6, 0xfff3a0, 1).strokeCircle(art.x, art.y, (art.width * art.scaleX) / 2 + 14)
      }
    },
  }
}
