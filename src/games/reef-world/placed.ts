import type { GameObjects, Scene } from 'phaser'
import { emitGameEvent } from '@/games/EventBus'
import { growRect, insideRect } from '@/games/reef-world/ambient'
import type { Rect } from '@/games/reef-world/ambient'
import { buildArt } from '@/games/reef-world/art'
import { BUILDINGS } from '@/games/reef-world/buildings'
import type { WorldLive } from '@/games/reef-world/types'
import { reducedMotion } from '@/games/shared/motion'
import { mixColor } from '@/games/reef-world/layers'
import { fillPolygon, seeded } from '@/games/reef-world/textures'
import { PLOTS, PLOT_FOOTPRINT, WORLD_HEIGHT, districtById } from '@/lib/reefWorld'
import type { Plot } from '@/lib/reefWorld'

/** Where a building's base sits below its plot's centre (the art is drawn around the centre). */
const BASE: Record<Plot['size'], number> = { small: 38, medium: 70, large: 102 }

/**
 * A plot is a sandy rock shelf for buildings to stand on, so the districts have shape even before
 * anything is built. All 70 go in one Graphics.
 */
function drawShelves(scene: Scene) {
  const g = scene.add.graphics().setDepth(-46)
  for (const plot of PLOTS) {
    const rand = seeded(plot.x * 7 + plot.y)
    const w = PLOT_FOOTPRINT[plot.size] * 0.95
    const top = plot.y + BASE[plot.size]
    const ground = districtById(plot.district).palette.ground
    const rock = mixColor(ground, 0x1e3a5f, 0.55)
    const deep = mixColor(ground, 0x0b2440, 0.75)
    // Rock body tapering down, with a lumpy underside.
    const pts = [{ x: plot.x - w / 2, y: top }]
    const steps = 7
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const depth = (0.35 + 0.55 * Math.sin(u * Math.PI)) * w * 0.32 * (0.8 + rand() * 0.4)
      pts.push({ x: plot.x - w / 2 + 8 + u * (w - 16), y: top + depth })
    }
    pts.push({ x: plot.x + w / 2, y: top })
    g.fillStyle(deep, 1)
    fillPolygon(g, pts)
    g.fillStyle(rock, 1)
    fillPolygon(g, [
      ...pts.slice(0, 1),
      ...pts.slice(1, -1).map((p) => ({ x: p.x, y: top + (p.y - top) * 0.6 })),
      ...pts.slice(-1),
    ])
    // Sand on top, a lighter lip, and a few pebbles and coral knobs on the rock.
    g.fillStyle(ground, 1).fillEllipse(plot.x, top, w, 26)
    g.fillStyle(mixColor(ground, 0xffffff, 0.35), 1).fillEllipse(
      plot.x - w * 0.08,
      top - 4,
      w * 0.7,
      9,
    )
    for (let k = 0; k < 3; k++) {
      g.fillStyle([0xf472b6, 0xfb923c, 0xa78bfa][k], 0.85)
      g.fillCircle(
        plot.x - w * 0.35 + rand() * w * 0.7,
        top + 16 + rand() * w * 0.12,
        4 + rand() * 5,
      )
    }
  }
}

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

  drawShelves(scene)
  // The pads are invisible until a building is being placed; then the plots it fits glow.
  const pads = new Map<string, GameObjects.Rectangle>()
  for (const plot of PLOTS) {
    const size = PLOT_FOOTPRINT[plot.size]
    const pad = scene.add.rectangle(plot.x, plot.y, size, size, 0xffffff, 0).setDepth(-45)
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
          pad.setFillStyle(0xffffff, 0).setStrokeStyle()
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
