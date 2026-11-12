import type { GameObjects, Scene } from 'phaser'

// Every picture in the world is drawn in code (no image files) and made into a texture once.

/** A small seeded random number generator, so the scenery is the same every visit. */
export function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Point = { x: number; y: number }

/** Fills a polygon with the graphics' current fill style. */
export function fillPolygon(g: GameObjects.Graphics, pts: Point[]): void {
  g.beginPath().moveTo(pts[0].x, pts[0].y)
  for (const p of pts.slice(1)) g.lineTo(p.x, p.y)
  g.closePath().fillPath()
}

export const RIDGE_W = 1600
export const RIDGE_H = 360
export const RAYS_W = 1024
export const RAYS_H = 1500

/** Makes the world's generated textures. Safe to call again; it only draws what's missing. */
export function buildWorldTextures(scene: Scene): void {
  const tex = scene.textures
  const g = scene.make.graphics({}, false)

  // Ridges: white silhouettes of rock and coral that tile sideways; tinted per layer for depth.
  for (const [i, key] of ['ridge-far', 'ridge-mid', 'ridge-near'].entries()) {
    if (tex.exists(key)) continue
    const rand = seeded(11 + i * 7)
    g.clear().fillStyle(0xffffff, 1)
    // Two clear rows at the bottom, so tiling never blends the base into the top edge.
    const base = RIDGE_H - 2
    const pts = [{ x: 0, y: base }]
    const steps = 14 - i * 3
    for (let s = 0; s <= steps; s++) {
      const x = (s / steps) * RIDGE_W
      // Both ends meet at the same height so it tiles without a seam.
      const edge = s === 0 || s === steps
      pts.push({ x, y: edge ? RIDGE_H * 0.55 : RIDGE_H * (0.15 + rand() * 0.55) })
    }
    pts.push({ x: RIDGE_W, y: base })
    fillPolygon(g, pts)
    // Coral knobs and fingers on top of the rock.
    for (let k = 0; k < 18 - i * 4; k++) {
      const x = rand() * RIDGE_W
      const base = RIDGE_H * (0.3 + rand() * 0.3)
      const r = 10 + rand() * 22
      g.fillEllipse(x, base, r * 1.6, r * 2.2)
    }
    g.generateTexture(key, RIDGE_W, RIDGE_H)
  }

  // Light shafts: slanted soft-edged beams from the surface, fading with depth through a real
  // canvas gradient (drawing the fade in slices showed as horizontal bands or lost precision).
  // Each beam is drawn again one tile to the left so the part off the right edge wraps cleanly.
  if (!tex.exists('rays')) {
    const rand = seeded(5)
    const canvas = tex.createCanvas('rays', RAYS_W, RAYS_H)
    const ctx = canvas?.getContext()
    if (canvas && ctx) {
      const fade = ctx.createLinearGradient(0, 0, 0, RAYS_H)
      fade.addColorStop(0, 'rgba(255,255,255,0.11)')
      fade.addColorStop(0.5, 'rgba(255,255,255,0.04)')
      fade.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = fade
      for (let k = 0; k < 7; k++) {
        const x = (k + rand() * 0.6) * (RAYS_W / 7)
        const w = 40 + rand() * 90
        const lean = 160 + rand() * 120
        for (const shift of [0, -RAYS_W]) {
          for (let layer = 0; layer < 4; layer++) {
            const grow = layer * 14
            ctx.beginPath()
            ctx.moveTo(x + shift - grow, 0)
            ctx.lineTo(x + shift + w + grow, 0)
            ctx.lineTo(x + shift + w + lean + grow * 2, RAYS_H)
            ctx.lineTo(x + shift + lean - grow * 2, RAYS_H)
            ctx.closePath()
            ctx.fill()
          }
        }
      }
      canvas.refresh()
    }
  }
  if (!tex.exists('bubble')) {
    g.clear().fillStyle(0xffffff, 0.7).fillCircle(8, 8, 7).generateTexture('bubble', 16, 16)
  }
  if (!tex.exists('plankton')) {
    g.clear().fillStyle(0xffffff, 1).fillCircle(4, 4, 3).generateTexture('plankton', 8, 8)
  }
  g.destroy()
}
