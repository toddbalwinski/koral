import type { GameObjects, Scene } from 'phaser'
import { dot, shadow, sparkle, start } from '@/games/reef-world/buildings/kit'
import type { BuildingArt } from '@/games/reef-world/buildings/kit'
import { gameFont } from '@/games/shared/constants'
import { fillPolygon } from '@/games/reef-world/textures'

// Café Row: warm colours, striped awnings. Same drawing rules as sports.ts.

/** A striped awning from x0 to x1, its top edge at y. */
function awning(g: GameObjects.Graphics, x0: number, x1: number, y: number, a: number, b: number) {
  const n = 8
  const w = (x1 - x0) / n
  for (let i = 0; i < n; i++) {
    g.fillStyle(i % 2 ? a : b, 1)
    fillPolygon(g, [
      { x: x0 + i * w, y },
      { x: x0 + (i + 1) * w, y },
      { x: x0 + (i + 1) * w + 3, y: y + 18 },
      { x: x0 + i * w - 3, y: y + 18 },
    ])
    g.fillEllipse(x0 + i * w + w / 2, y + 18, w + 2, 10)
  }
}

/** Steam that rises from a point; three puffs, animated by `idle`. */
function steam(scene: Scene, c: GameObjects.Container, x: number, y: number) {
  return [0, 1, 2].map((i) => dot(scene, c, x, y - i * 10, 6 + i * 2, 0xffffff, 0.5))
}

function animateSteam(
  puffs: GameObjects.Arc[],
  baseX: number,
  baseY: number,
  t: number,
  reduced: boolean,
) {
  puffs.forEach((p, i) => {
    const k = reduced ? i / 3 : (t / 2000 + i / 3) % 1
    p.y = baseY - k * 40
    p.x = baseX + Math.sin(k * 5 + i) * 5
    p.setAlpha(reduced ? 0.35 : 0.55 * (1 - k))
  })
}

const iceCreamCart: BuildingArt = {
  size: 'small',
  build(scene, level) {
    const { c, g } = start(scene, 100, 110)
    shadow(g, 80, 44)
    g.fillStyle(0xfdf2f8, 1).fillRoundedRect(-36, -2, 72, 36, 6)
    g.fillStyle(0xf9a8d4, 1).fillRect(-36, 10, 72, 8)
    g.fillStyle(0x374151, 1).fillCircle(-22, 38, 7).fillCircle(22, 38, 7)
    g.fillStyle(0x9ca3af, 1).fillCircle(-22, 38, 3).fillCircle(22, 38, 3)
    g.lineStyle(3, 0x6b7280, 1).lineBetween(36, 4, 46, -8)
    // Cones on top.
    for (const [x, col] of [
      [-18, 0xf472b6],
      [0, 0xfef3c7],
      [18, 0x86efac],
    ] as const) {
      g.fillStyle(0xd97706, 1).fillTriangle(x - 6, -4, x + 6, -4, x, 10)
      g.fillStyle(col, 1).fillCircle(x, -8, 7)
    }
    if (level >= 2) {
      g.lineStyle(2, 0x6b7280, 1).lineBetween(0, -12, 0, -44)
      awning(g, -34, 34, -58, 0xf472b6, 0xffffff)
    }
    if (level >= 3) {
      sparkle(g, -40, -30, 8)
      sparkle(g, 40, -40, 6)
    }
    const cherry = dot(scene, c, 0, -16, 3, 0xdc2626)
    c.setData('cherry', cherry)
    return c
  },
  idle(c, t, reduced) {
    const cherry = c.getData('cherry') as GameObjects.Arc
    cherry.y = reduced ? -16 : -16 - Math.abs(Math.sin(t / 500)) * 3
  },
}

const bakery: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 170)
    shadow(g, 180, 72)
    g.fillStyle(0xfde68a, 1).fillRect(-74, -40, 148, 110)
    g.fillStyle(0x92400e, 1)
    fillPolygon(g, [
      { x: -84, y: -38 },
      { x: 0, y: -72 },
      { x: 84, y: -38 },
    ])
    g.fillStyle(0x78350f, 1).fillRect(40, -80, 16, 28) // chimney
    // An arched shop window full of bread.
    g.fillStyle(0xfef9c3, 1).fillRoundedRect(-62, -8, 74, 56, { tl: 30, tr: 30, bl: 0, br: 0 })
    g.lineStyle(3, 0x92400e, 1).strokeRoundedRect(-62, -8, 74, 56, { tl: 30, tr: 30, bl: 0, br: 0 })
    for (const [x, y] of [
      [-44, 34],
      [-24, 34],
      [-4, 34],
      [-34, 20],
      [-14, 20],
    ]) {
      g.fillStyle(0xd97706, 1).fillEllipse(x, y, 18, 10)
      g.lineStyle(1.5, 0x92400e, 0.8)
        .lineBetween(x - 4, y - 2, x - 2, y + 2)
        .lineBetween(x + 2, y - 2, x + 4, y + 2)
    }
    g.fillStyle(0x7c2d12, 1).fillRect(26, 14, 30, 56) // door
    g.fillStyle(0xfacc15, 1).fillCircle(50, 42, 2.5)
    awning(g, -74, 74, -40, 0xef4444, 0xffffff)
    const sign = scene.add
      .text(0, -56, 'BAKERY', {
        fontFamily: gameFont(),
        fontSize: '15px',
        color: '#fef3c7',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
    c.add(sign)
    if (level >= 2) {
      // An outside table with an umbrella.
      g.fillStyle(0x7c2d12, 1).fillRect(-92, 50, 30, 4).fillRect(-79, 54, 4, 16)
      g.lineStyle(2, 0x6b7280, 1).lineBetween(-77, 50, -77, 18)
      g.fillStyle(0xef4444, 1).fillTriangle(-98, 22, -56, 22, -77, 8)
    }
    if (level >= 3) {
      g.fillStyle(0xfff3a0, 0.25).fillRect(-62, -8, 74, 56)
      sparkle(g, -50, -70, 9)
      sparkle(g, 70, -60, 7)
    }
    c.setData('steam', steam(scene, c, 48, -86))
    return c
  },
  idle(c, t, reduced) {
    animateSteam(c.getData('steam') as GameObjects.Arc[], 48, -86, t, reduced)
  },
}

const coffeeReefCafe: BuildingArt = {
  size: 'large',
  build(scene, level) {
    const { c, g } = start(scene, 310, 230)
    shadow(g, 300, 100)
    // The café: teal walls, wide windows, a giant cup on the roof.
    g.fillStyle(0x0d9488, 1).fillRect(-120, -50, 240, 140)
    g.fillStyle(0x115e59, 1).fillRect(-126, -58, 252, 12)
    g.fillStyle(0xccfbf1, 1).fillRect(-104, -20, 80, 54).fillRect(24, -20, 80, 54)
    g.lineStyle(3, 0x115e59, 1).strokeRect(-104, -20, 80, 54).strokeRect(24, -20, 80, 54)
    g.lineBetween(-64, -20, -64, 34).lineBetween(64, -20, 64, 34)
    g.fillStyle(0x78350f, 1).fillRect(-14, 20, 28, 70)
    awning(g, -120, 120, -46, 0x7c2d12, 0xfef3c7)
    // Cup sign.
    g.fillStyle(0xffffff, 1).fillRoundedRect(-24, -100, 48, 40, { tl: 0, tr: 0, bl: 16, br: 16 })
    g.lineStyle(5, 0xffffff, 1).strokeCircle(30, -82, 9)
    g.fillStyle(0x78350f, 1).fillEllipse(0, -98, 44, 8)
    // Tables outside.
    const table = (x: number, umbrella: number) => {
      g.fillStyle(0x334155, 1)
        .fillRect(x - 16, 84, 32, 4)
        .fillRect(x - 2, 88, 4, 16)
      g.lineStyle(2, 0x6b7280, 1).lineBetween(x, 84, x, 56)
      g.fillStyle(umbrella, 1).fillTriangle(x - 26, 60, x + 26, 60, x, 44)
      g.fillStyle(0xffffff, 1).fillCircle(x - 8, 82, 3)
    }
    table(-140, 0xf97316)
    if (level >= 2) {
      table(140, 0x22c55e)
      // String lights along the awning.
      for (let x = -116; x <= 116; x += 16) {
        g.fillStyle(0xfef08a, 0.3).fillCircle(x, -20 + Math.abs(Math.sin(x / 30)) * 6, 6)
        g.fillStyle(0xfef08a, 1).fillCircle(x, -20 + Math.abs(Math.sin(x / 30)) * 6, 2.5)
      }
    }
    if (level >= 3) {
      g.fillStyle(0xfff3a0, 0.25).fillRect(-104, -20, 80, 54).fillRect(24, -20, 80, 54)
      sparkle(g, -90, -90, 10)
      sparkle(g, 90, -84, 8)
    }
    c.setData('steam', steam(scene, c, 0, -110))
    return c
  },
  idle(c, t, reduced) {
    animateSteam(c.getData('steam') as GameObjects.Arc[], 0, -110, t, reduced)
  },
}

export const CAFE: Record<string, BuildingArt> = {
  'ice-cream-cart': iceCreamCart,
  bakery,
  'coffee-reef-cafe': coffeeReefCafe,
}
