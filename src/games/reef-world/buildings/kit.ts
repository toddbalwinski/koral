import type { GameObjects, Scene } from 'phaser'
import type { PlotSize } from '@/lib/reefWorld'

export type Level = 1 | 2 | 3

/** How a placed thing is drawn and animated. Registered by catalogue id in `buildings/index.ts`. */
export type BuildingArt = {
  /** The plot size it is drawn for (the catalogue's size; null = free placement). Centred on (0, 0). */
  size: PlotSize | null
  build(scene: Scene, level: Level): GameObjects.Container
  /** Called every frame while the building is near the camera. Skip motion when `reduced`. */
  idle?(c: GameObjects.Container, t: number, reduced: boolean): void
}

/** A container with one Graphics for the static drawing, sized for clicking. */
export function start(scene: Scene, w: number, h: number) {
  const g = scene.add.graphics()
  const c = scene.add.container(0, 0, [g])
  c.setSize(w, h)
  return { c, g }
}

/** Soft ground shadow under a building. */
export function shadow(g: GameObjects.Graphics, w: number, y: number) {
  g.fillStyle(0x000000, 0.16).fillEllipse(0, y, w, w * 0.12)
}

/** A filled circle as its own object (so idle() can move it). */
export function dot(
  scene: Scene,
  c: GameObjects.Container,
  x: number,
  y: number,
  r: number,
  colour: number,
  alpha = 1,
): GameObjects.Arc {
  const d = scene.add.circle(x, y, r, colour, alpha)
  c.add(d)
  return d
}

/** Four-point sparkle, for level 3. */
export function sparkle(
  g: GameObjects.Graphics,
  x: number,
  y: number,
  r: number,
  colour = 0xfff3a0,
) {
  g.fillStyle(colour, 0.95)
  g.fillTriangle(x, y - r, x + r * 0.28, y, x - r * 0.28, y)
  g.fillTriangle(x, y + r, x + r * 0.28, y, x - r * 0.28, y)
  g.fillTriangle(x - r, y, x, y + r * 0.28, x, y - r * 0.28)
  g.fillTriangle(x + r, y, x, y + r * 0.28, x, y - r * 0.28)
}

export const calmOr = <T>(reduced: boolean, still: T, moving: T): T => (reduced ? still : moving)
