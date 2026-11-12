import type { GameObjects } from 'phaser'
import { dot, shadow, sparkle, start } from '@/games/reef-world/buildings/kit'
import type { BuildingArt } from '@/games/reef-world/buildings/kit'
import { fillPolygon } from '@/games/reef-world/textures'

// Wellness Grotto: calm, soft light. Same drawing rules as sports.ts.

const yogaStudio: BuildingArt = {
  size: 'large',
  build(scene, level) {
    const { c, g } = start(scene, 300, 220)
    // A sunrise glow behind the studio grows with level.
    if (level >= 2) {
      g.fillStyle(0xfdba74, level >= 3 ? 0.24 : 0.16).fillCircle(0, -30, 120)
      g.fillStyle(0xfef3c7, level >= 3 ? 0.3 : 0.2).fillCircle(0, -30, 70)
    }
    shadow(g, 290, 92)
    // Wooden deck.
    g.fillStyle(0xa16207, 1).fillRoundedRect(-145, -20, 290, 110, 10)
    g.fillStyle(0xd6a35c, 1).fillRoundedRect(-139, -14, 278, 98, 7)
    g.lineStyle(1, 0xa16207, 0.35)
    for (let y = -4; y < 84; y += 14) g.lineBetween(-139, y, 139, y)
    // Roof on four posts, open at the front.
    g.fillStyle(0x7c5a2a, 1)
    for (const x of [-130, -50, 50, 130]) g.fillRect(x - 3, -70, 6, 56)
    g.fillStyle(0x0f766e, 1)
    fillPolygon(g, [
      { x: -150, y: -68 },
      { x: 0, y: -108 },
      { x: 150, y: -68 },
      { x: 138, y: -58 },
      { x: -138, y: -58 },
    ])
    g.fillStyle(0x14b8a6, 1)
    fillPolygon(g, [
      { x: -150, y: -68 },
      { x: 0, y: -108 },
      { x: 0, y: -98 },
      { x: -140, y: -62 },
    ])
    // Mats.
    const mats =
      level >= 2
        ? [0xf472b6, 0x60a5fa, 0xa78bfa, 0x34d399, 0xfbbf24]
        : [0xf472b6, 0x60a5fa, 0xa78bfa]
    mats.forEach((colour, i) => {
      const x = -110 + i * (220 / (mats.length - 1 || 1))
      g.fillStyle(colour, 1).fillRoundedRect(x - 18, 10, 36, 62, 6)
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(x - 14, 14, 6, 54, 3)
    })
    // Plants either side.
    for (const x of [-138, 138]) {
      g.fillStyle(0x9a3412, 1).fillRoundedRect(x - 9, 66, 18, 18, 4)
      g.fillStyle(0x16a34a, 1)
        .fillCircle(x, 56, 15)
        .fillCircle(x - 9, 64, 10)
        .fillCircle(x + 9, 64, 10)
    }
    if (level >= 3) {
      for (const x of [-100, 0, 100]) {
        g.lineStyle(1.5, 0x7c5a2a, 1).lineBetween(x, -62, x, -44)
        g.fillStyle(0xfff3a0, 0.3).fillCircle(x, -38, 16)
        g.fillStyle(0xfb7185, 1).fillEllipse(x, -38, 12, 16)
      }
      sparkle(g, -90, -90, 9)
      sparkle(g, 100, -80, 7)
      sparkle(g, 0, -120, 8)
    }
    const glow = dot(scene, c, 0, -30, 92, 0xfef3c7, 0)
    c.setData('glow', glow)
    c.sendToBack(glow)
    return c
  },
  idle(c, t, reduced) {
    const glow = c.getData('glow') as GameObjects.Arc
    glow.setAlpha(reduced ? 0.08 : 0.06 + 0.06 * Math.sin(t / 1200))
  },
}

const bubbleSpa: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 150)
    shadow(g, 180, 62)
    g.fillStyle(0xe2e8f0, 1).fillEllipse(0, 20, 170, 100)
    g.fillStyle(0xcbd5e1, 1).fillEllipse(0, 24, 150, 84)
    g.fillStyle(0x67e8f9, 1).fillEllipse(0, 22, 140, 74)
    g.fillStyle(0xa5f3fc, 0.7).fillEllipse(-20, 14, 70, 22)
    // Rocks at the back and a plant.
    g.fillStyle(0x94a3b8, 1)
      .fillCircle(-62, -16, 12)
      .fillCircle(-44, -22, 9)
      .fillCircle(60, -18, 11)
    g.fillStyle(0x22c55e, 1)
      .fillTriangle(70, -14, 80, -50, 88, -12)
      .fillTriangle(60, -14, 62, -42, 72, -12)
    if (level >= 2) {
      g.fillStyle(0xf9a8d4, 1).fillCircle(-30, 4, 7).fillCircle(-22, 0, 6) // floating flowers
      g.fillStyle(0xfef08a, 1).fillCircle(-26, 2, 2.5)
    }
    if (level >= 3) {
      g.fillStyle(0xa5f3fc, 0.3).fillEllipse(0, 22, 170, 94)
      sparkle(g, -50, -40, 9, 0xffffff)
      sparkle(g, 56, -34, 7, 0xffffff)
    }
    const bubbles = [0, 1, 2, 3, 4].map((i) =>
      dot(scene, c, -36 + i * 18, 20, 4 + (i % 3), 0xffffff, 0.8),
    )
    c.setData('bubbles', bubbles)
    return c
  },
  idle(c, t, reduced) {
    const bubbles = c.getData('bubbles') as GameObjects.Arc[]
    bubbles.forEach((b, i) => {
      const p = reduced ? 0.3 : (t / 1800 + i * 0.21) % 1
      b.y = 28 - p * 62
      b.setAlpha(reduced ? 0.6 : 0.85 * (1 - p))
    })
  },
}

const meditationGarden: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 140)
    shadow(g, 180, 58)
    g.fillStyle(0x78716c, 1).fillRoundedRect(-92, -60, 184, 120, 18)
    g.fillStyle(0xf5e9d0, 1).fillRoundedRect(-86, -54, 172, 108, 14)
    // Raked sand: concentric rings around the stones.
    g.lineStyle(2, 0xd9c7a1, 1)
    for (const r of [14, 26, 38, 50]) g.strokeEllipse(-10, 0, r * 2.4, r * 1.7)
    // Stacked stones.
    g.fillStyle(0x6b7280, 1).fillEllipse(-10, 14, 40, 18)
    g.fillStyle(0x9ca3af, 1).fillEllipse(-10, 2, 28, 14)
    g.fillStyle(0xd1d5db, 1).fillEllipse(-10, -8, 18, 10)
    // Bamboo.
    for (const [x, h] of [
      [66, 70],
      [74, 56],
      [58, 50],
    ]) {
      g.fillStyle(0x4d7c0f, 1).fillRect(x - 3, 44 - h, 6, h)
      g.fillStyle(0x84cc16, 1).fillRect(x - 3, 44 - h, 2, h)
    }
    if (level >= 2) {
      g.fillStyle(0x4b5563, 1).fillRect(-70, -22, 8, 30) // stone lantern
      g.fillStyle(0x6b7280, 1).fillRect(-74, -30, 16, 8)
      g.fillStyle(0xfff3a0, 1).fillRect(-68, -17, 4, 8)
    }
    if (level >= 3) {
      sparkle(g, -10, -40, 9)
      g.fillStyle(0xfff3a0, 0.25).fillCircle(-66, -14, 24)
    }
    const orbs = [0, 1, 2].map((i) =>
      dot(scene, c, -40 + i * 30, -34, 4, level >= 3 ? 0xfff3a0 : 0xe0f2fe, level >= 3 ? 0.95 : 0),
    )
    c.setData('orbs', orbs)
    return c
  },
  idle(c, t, reduced) {
    const orbs = c.getData('orbs') as GameObjects.Arc[]
    orbs.forEach((o, i) => {
      o.y = reduced ? -34 : -34 + Math.sin(t / 900 + i * 2) * 8
    })
  },
}

const lantern: BuildingArt = {
  size: 'small',
  build(scene, level) {
    const { c, g } = start(scene, 100, 110)
    shadow(g, 60, 44)
    g.fillStyle(0x475569, 1).fillRect(-3, -20, 6, 62)
    g.fillStyle(0x334155, 1).fillRoundedRect(-14, 38, 28, 8, 3)
    g.fillStyle(0x334155, 1).fillTriangle(-16, -22, 16, -22, 0, -40)
    g.fillStyle(0xfef3c7, 1).fillRoundedRect(-11, -22, 22, 28, 5)
    g.lineStyle(2, 0x334155, 1).strokeRoundedRect(-11, -22, 22, 28, 5)
    if (level >= 2) {
      g.fillStyle(0xfef9c3, 1).fillRoundedRect(-8, -19, 16, 22, 4)
      g.fillStyle(0x334155, 1).fillRect(-26, -4, 12, 4).fillRect(14, -4, 12, 4) // side arms
    }
    const halo = dot(scene, c, 0, -9, level >= 3 ? 44 : 30, 0xfde68a, 0.25)
    c.setData('halo', halo)
    c.sendToBack(halo)
    if (level >= 3) {
      sparkle(g, -34, -30, 8)
      sparkle(g, 34, -10, 6)
    }
    return c
  },
  idle(c, t, reduced) {
    const halo = c.getData('halo') as GameObjects.Arc
    halo.setAlpha(reduced ? 0.25 : 0.2 + 0.1 * Math.sin(t / 260 + Math.sin(t / 97)))
  },
}

export const WELLNESS: Record<string, BuildingArt> = {
  'yoga-studio': yogaStudio,
  'bubble-spa': bubbleSpa,
  'meditation-garden': meditationGarden,
  lantern,
}
