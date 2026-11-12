import type { Scene } from 'phaser'
import { DISTRICTS, WORLD_HEIGHT, WORLD_WIDTH, districtById } from '@/lib/reefWorld'
import type { DistrictId } from '@/lib/reefWorld'
import { RAYS_H, RIDGE_H, buildWorldTextures, fillPolygon } from '@/games/reef-world/textures'

/** How far a layer sits behind the action: 1 moves with the world, 0 stays fixed on screen. */
export function parallaxOffset(camX: number, factor: number): number {
  return camX * (1 - factor)
}

/** Blends two 0xRRGGBB colours (t = 0 gives a, t = 1 gives b). */
export function mixColor(a: number, b: number, t: number): number {
  const ch = (shift: number) =>
    Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift
  return ch(16) | ch(8) | ch(0)
}

/** The four water themes: a tint over every district, and how strong the light shafts are. */
export const WATER_THEMES: Record<string, { tint: number; amount: number; rays: number }> = {
  deep: { tint: 0x000000, amount: 0, rays: 0.35 },
  sunlit: { tint: 0xbff4ff, amount: 0.35, rays: 0.55 },
  twilight: { tint: 0x6a3fa0, amount: 0.45, rays: 0.2 },
  'glow-night': { tint: 0x050b2a, amount: 0.6, rays: 0 },
}
const theme = (water: string) => WATER_THEMES[water] ?? WATER_THEMES.deep
const themed = (colour: number, water: string) =>
  mixColor(colour, theme(water).tint, theme(water).amount)

/** A district's surface water colour under a water theme. */
export function districtTint(water: string, district: DistrictId): number {
  return themed(districtById(district).palette.top, water)
}

const COLS = 3
const ROWS = 3
const CELL_W = WORLD_WIDTH / COLS
const CELL_H = WORLD_HEIGHT / ROWS

const cellOf = (c: number, r: number) =>
  DISTRICTS.find((d) => d.x === c * CELL_W && d.y === r * CELL_H)!

/**
 * Colour at each corner of the district grid (4 x 4). Each corner averages the districts that
 * touch it, so neighbouring districts blend into each other instead of meeting at a hard line.
 */
export function vertexColors(water: string): number[][] {
  return Array.from({ length: ROWS + 1 }, (_, vy) =>
    Array.from({ length: COLS + 1 }, (_, vx) => {
      const seen: number[] = []
      for (const r of [vy - 1, vy]) {
        for (const c of [vx - 1, vx]) {
          if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue
          const p = cellOf(c, r).palette
          // The district below this corner contributes its top colour, the one above its bottom.
          seen.push(themed(r === vy ? p.top : p.bottom, water))
        }
      }
      return seen.reduce(
        (mixed, colour, i) => (i === 0 ? colour : mixColor(mixed, colour, 1 / (i + 1))),
        0,
      )
    }),
  )
}

const SHAFT_FACTOR = 0.6

/** Where ridges and sand sit inside each district row. */
export const GROUND_BAND = 90

export type Layers = {
  /** Call every frame with the camera's scroll and the time in ms. */
  update(camX: number, camY: number, t: number): void
  /** Drops the costly extras (two ridge layers, light shafts) while the scene is running. */
  simplify(): void
}

/** Draws the sea, sand, three parallax ridge layers and light shafts. */
export function createLayers(scene: Scene, water: string, lowDetail: boolean): Layers {
  buildWorldTextures(scene)

  // The sea: one gradient per district cell, corners shared with the neighbours.
  const sea = scene.add.graphics().setDepth(-100)
  const v = vertexColors(water)
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      sea.fillGradientStyle(v[r][c], v[r][c + 1], v[r + 1][c], v[r + 1][c + 1], 1)
      sea.fillRect(c * CELL_W, r * CELL_H, CELL_W, CELL_H)
    }
  }

  // Ridges: far to near, each tinted toward the water (fog) and moving less than the camera.
  const deepest = themed(0x0b2a4a, water)
  const heavy: { setVisible(v: boolean): unknown }[] = []
  const layerSet = [
    { key: 'ridge-far', factor: 0.55, fog: 0.75, alpha: 0.7 },
    { key: 'ridge-mid', factor: 0.75, fog: 0.5, alpha: 0.85 },
    { key: 'ridge-near', factor: 0.9, fog: 0.25, alpha: 1 },
  ]
  for (let r = 0; r < ROWS; r++) {
    const floorY = (r + 1) * CELL_H - GROUND_BAND
    for (const [i, l] of layerSet.entries()) {
      if (lowDetail && i > 0) continue
      const ridge = scene.add
        .tileSprite(0, floorY - RIDGE_H * (0.9 - i * 0.12), WORLD_WIDTH, RIDGE_H, l.key)
        .setOrigin(0, 0)
        .setScrollFactor(l.factor, 1)
        .setTint(mixColor(themed(0x2a6f8f, water), deepest, l.fog))
        .setAlpha(l.alpha)
        .setDepth(-90 + i)
      if (i > 0) heavy.push(ridge)
    }
  }

  // Sand: each district's ground colour, with a gently rolling top edge.
  const sand = scene.add.graphics().setDepth(-50)
  for (const d of DISTRICTS) {
    const top = d.y + d.h - GROUND_BAND
    const pts = [{ x: d.x, y: d.y + d.h }]
    for (let x = 0; x <= d.w; x += 100) {
      pts.push({ x: d.x + x, y: top + Math.sin((d.x + x) / 160) * 10 })
    }
    pts.push({ x: d.x + d.w, y: d.y + d.h })
    sand.fillStyle(themed(d.palette.ground, water), 1)
    fillPolygon(sand, pts)
  }

  // Light shafts over the whole top of the world; drifting slowly, brighter in sunlit water.
  const strength = theme(water).rays
  const rays =
    strength > 0 && !lowDetail
      ? scene.add
          .tileSprite(0, 0, WORLD_WIDTH, RAYS_H, 'rays')
          .setOrigin(0, 0)
          .setAlpha(strength)
          .setBlendMode('ADD')
          .setDepth(-40)
      : null

  if (rays) heavy.push(rays)

  return {
    simplify: () => heavy.forEach((o) => o.setVisible(false)),
    update(camX, _camY, t) {
      // The shafts drift slowly and trail the camera (they sit far behind the action).
      if (rays) rays.tilePositionX = t * 0.012 - parallaxOffset(camX, SHAFT_FACTOR)
    },
  }
}
