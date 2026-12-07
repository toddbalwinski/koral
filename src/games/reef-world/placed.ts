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

/** Above the shelf's sand line in its texture (room for the sand ellipse's top half). */
const SHELF_TOP = 16

/**
 * A plot is a sandy rock shelf for buildings to stand on, so the districts have shape even before
 * anything is built. Each district and size gets one baked texture (27 in all) and every plot is a
 * sprite of it: drawing all 70 as live vector shapes cost several fps on software WebGL.
 */
function shelfTexture(scene: Scene, plot: Plot): string {
  const key = `shelf-${plot.district}-${plot.size}`
  if (scene.textures.exists(key)) return key
  const rand = seeded(plot.district.length * 97 + PLOT_FOOTPRINT[plot.size])
  const w = PLOT_FOOTPRINT[plot.size] * 0.95
  const W = Math.ceil(w) + 4
  const H = Math.ceil(SHELF_TOP + w * 0.32 * 1.25 + 8)
  const cx = W / 2
  const top = SHELF_TOP
  const ground = districtById(plot.district).palette.ground
  const rock = mixColor(ground, 0x1e3a5f, 0.55)
  const deep = mixColor(ground, 0x0b2440, 0.75)
  const g = scene.make.graphics({}, false)
  // Rock body tapering down, with a lumpy underside.
  const pts = [{ x: cx - w / 2, y: top }]
  const steps = 7
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const depth = (0.35 + 0.55 * Math.sin(u * Math.PI)) * w * 0.32 * (0.8 + rand() * 0.4)
    pts.push({ x: cx - w / 2 + 8 + u * (w - 16), y: top + depth })
  }
  pts.push({ x: cx + w / 2, y: top })
  g.fillStyle(deep, 1)
  fillPolygon(g, pts)
  g.fillStyle(rock, 1)
  fillPolygon(g, [
    ...pts.slice(0, 1),
    ...pts.slice(1, -1).map((p) => ({ x: p.x, y: top + (p.y - top) * 0.6 })),
    ...pts.slice(-1),
  ])
  // Sand on top, a lighter lip, and a few pebbles and coral knobs on the rock.
  g.fillStyle(ground, 1).fillEllipse(cx, top, w, 26)
  g.fillStyle(mixColor(ground, 0xffffff, 0.35), 1).fillEllipse(cx - w * 0.08, top - 4, w * 0.7, 9)
  for (let k = 0; k < 3; k++) {
    g.fillStyle([0xf472b6, 0xfb923c, 0xa78bfa][k], 0.85)
    g.fillCircle(cx - w * 0.35 + rand() * w * 0.7, top + 16 + rand() * w * 0.12, 4 + rand() * 5)
  }
  g.generateTexture(key, W, H)
  g.destroy()
  return key
}

function drawShelves(scene: Scene) {
  PLOTS.forEach((plot, i) => {
    const key = shelfTexture(scene, plot)
    const tex = scene.textures.get(key).getSourceImage()
    scene.add
      .image(plot.x, plot.y + BASE[plot.size], key)
      .setOrigin(0.5, SHELF_TOP / tex.height)
      .setFlipX(i % 2 === 1) // neighbours of the same size don't look identical
      .setDepth(-46)
  })
}

/** Each level makes a thing this much bigger. */
const LEVEL_GROWTH = 0.12

export type PlacedLayer = {
  apply(live: WorldLive): void
  /** Shows and animates only the things within the camera's view plus a margin. */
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
    const pad = scene.add
      .rectangle(plot.x, plot.y, size, size, 0xffffff, 0)
      .setDepth(-45)
      .setVisible(false)
    pads.set(plot.id, pad)
  }

  const things = new Map<string, { art: GameObjects.Container; stamp: string; itemId: string }>()
  const ring = scene.add.graphics().setDepth(9)
  let pulse: { stop(): unknown } | null = null

  return {
    update(view, t) {
      // Only what's near the camera is drawn or animated: Phaser would otherwise redraw every
      // building's shapes each frame, wherever it is (a full reef fell under 30 fps). The margin
      // covers half the largest building so nothing pops in at the edge.
      const area = growRect(
        { x: view.x - 200, y: view.y - 200, w: view.w + 400, h: view.h + 400 },
        0.1,
      )
      for (const { art, itemId } of things.values()) {
        const near = insideRect(area, art.x, art.y)
        if (art.visible !== near) art.setVisible(near)
        const idle = BUILDINGS[itemId]?.idle
        // Each thing runs on its own clock (offset by where it sits): in step, a reef full of
        // glinting chests and breathing corals pulses as one.
        if (near && idle) idle(art, t + art.x * 7 + art.y * 13, calm)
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
          pad.setVisible(true).setFillStyle(0xfff3a0, 0.28).setStrokeStyle(6, 0xfff3a0, 0.95)
          pad
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => emitGameEvent('plot-selected', id))
          litPads.push(pad)
        } else {
          // Hidden pads cost nothing to draw and can't be tapped.
          pad.setVisible(false)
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
