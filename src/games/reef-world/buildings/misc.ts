import type { GameObjects, Scene } from 'phaser'
import { dot, shadow, sparkle, start } from '@/games/reef-world/buildings/kit'
import type { BuildingArt } from '@/games/reef-world/buildings/kit'
import { GAME_FONT } from '@/games/shared/constants'
import { fillPolygon } from '@/games/reef-world/textures'

// Home Reef, Wreck Yard, Kelp Forest and Deep Trench buildings. Same drawing rules as sports.ts.

const label = (scene: Scene, c: GameObjects.Container, text: string, y: number, colour: string) =>
  c.add(
    scene.add
      .text(0, y, text, {
        fontFamily: GAME_FONT,
        fontSize: '15px',
        color: colour,
        fontStyle: 'bold',
      })
      .setOrigin(0.5),
  )

const bench: BuildingArt = {
  size: 'small',
  build(scene, level) {
    const { c, g } = start(scene, 100, 90)
    shadow(g, 80, 30)
    g.fillStyle(0x6b7280, 1).fillRect(-30, 4, 4, 24).fillRect(26, 4, 4, 24)
    g.fillStyle(0x92400e, 1)
    for (const y of [-22, -12]) g.fillRoundedRect(-38, y, 76, 7, 2)
    g.fillStyle(0xb45309, 1).fillRoundedRect(-40, 2, 80, 8, 2)
    g.fillStyle(0x6b7280, 1).fillRect(-34, -24, 4, 30).fillRect(30, -24, 4, 30)
    if (level >= 2) {
      g.fillStyle(0x9a3412, 1).fillRoundedRect(36, 12, 14, 16, 3)
      g.fillStyle(0x16a34a, 1).fillCircle(43, 6, 9).fillCircle(37, 10, 6).fillCircle(49, 10, 6)
    }
    if (level >= 3) {
      g.lineStyle(3, 0x475569, 1).lineBetween(-46, 28, -46, -34)
      g.fillStyle(0xfff3a0, 0.28).fillCircle(-46, -38, 16)
      g.fillStyle(0xfef9c3, 1).fillCircle(-46, -38, 6)
      sparkle(g, 20, -38, 7)
    }
    return c
  },
}

const bubbleFountain: BuildingArt = {
  size: 'small',
  build(scene, level) {
    const { c, g } = start(scene, 100, 100)
    shadow(g, 90, 36)
    g.fillStyle(0x94a3b8, 1).fillEllipse(0, 24, 84, 28)
    g.fillStyle(0x67e8f9, 1).fillEllipse(0, 22, 72, 20)
    g.fillStyle(0x94a3b8, 1).fillRect(-6, -22, 12, 44)
    g.fillStyle(0xcbd5e1, 1).fillEllipse(0, -22, 34, 10)
    if (level >= 2) {
      g.fillStyle(0xcbd5e1, 1).fillEllipse(0, 4, 50, 12)
      g.fillStyle(0x67e8f9, 1).fillEllipse(0, 3, 42, 8)
    }
    if (level >= 3) {
      sparkle(g, -34, -24, 8, 0xffffff)
      sparkle(g, 34, -10, 6, 0xffffff)
    }
    const bubbles = [0, 1, 2, 3].map((i) =>
      dot(scene, c, -6 + i * 4, -26, 3 + (i % 2), 0xe0f2fe, 0.85),
    )
    c.setData('bubbles', bubbles)
    return c
  },
  idle(c, t, reduced) {
    ;(c.getData('bubbles') as GameObjects.Arc[]).forEach((b, i) => {
      const p = reduced ? 0.2 : (t / 1500 + i / 4) % 1
      b.y = -26 - p * 46
      b.x = -6 + i * 4 + Math.sin(p * 8 + i) * 6
      b.setAlpha(reduced ? 0.7 : 0.9 * (1 - p))
    })
  },
}

const library: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 170)
    shadow(g, 180, 72)
    g.fillStyle(0xb45309, 1).fillRect(-80, -40, 160, 110)
    g.fillStyle(0x92400e, 1)
    for (let y = -34; y < 70; y += 12) g.fillRect(-80, y, 160, 1.5) // brick courses
    g.fillStyle(0x7c2d12, 1)
    fillPolygon(g, [
      { x: -90, y: -38 },
      { x: 0, y: -78 },
      { x: 90, y: -38 },
    ])
    g.fillStyle(0xfef3c7, 1).fillRect(-62, -62, 124, 16)
    label(scene, c, 'LIBRARY', -54, '#7c2d12')
    // Windows full of books.
    const spines = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0x8b5cf6, 0xf97316]
    for (const wx of [-62, 28]) {
      g.fillStyle(0xfef9c3, 1).fillRect(wx, -24, 34, 44)
      for (let shelf = 0; shelf < 2; shelf++) {
        for (let b = 0; b < 5; b++) {
          g.fillStyle(spines[(b + shelf * 2) % 6], 1).fillRect(
            wx + 3 + b * 6,
            -20 + shelf * 21,
            5,
            17,
          )
        }
      }
      g.lineStyle(3, 0x7c2d12, 1).strokeRect(wx, -24, 34, 44)
    }
    g.fillStyle(0x7c2d12, 1).fillRoundedRect(-14, 16, 28, 54, { tl: 14, tr: 14, bl: 0, br: 0 })
    g.fillStyle(0xd6d3d1, 1).fillRect(-30, 70, 60, 6)
    if (level >= 2) {
      // A reading tree.
      g.fillStyle(0x78350f, 1).fillRect(-96, 20, 8, 50)
      g.fillStyle(0x16a34a, 1).fillCircle(-92, 10, 18).fillCircle(-80, 20, 12)
    }
    if (level >= 3) {
      g.fillStyle(0xfff3a0, 0.3).fillRect(-62, -24, 34, 44).fillRect(28, -24, 34, 44)
      sparkle(g, 60, -72, 9)
      sparkle(g, -60, -70, 7)
    }
    // A book that flaps around the roof.
    const book = scene.add.graphics()
    book
      .fillStyle(0xffffff, 1)
      .fillTriangle(0, 0, -12, -6, -12, 6)
      .fillTriangle(0, 0, 12, -6, 12, 6)
    book.fillStyle(0x3b82f6, 1).fillRect(-1, -6, 2, 12)
    c.add(book)
    c.setData('book', book)
    return c
  },
  idle(c, t, reduced) {
    const book = c.getData('book') as GameObjects.Graphics
    book.setPosition(
      reduced ? 40 : Math.cos(t / 1400) * 60,
      reduced ? -86 : -92 + Math.sin(t / 700) * 8,
    )
    book.scaleY = reduced ? 1 : 0.6 + Math.abs(Math.sin(t / 160)) * 0.4
  },
}

const arcade: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 170)
    shadow(g, 180, 72)
    g.fillStyle(0x312e81, 1).fillRect(-80, -40, 160, 110)
    g.fillStyle(0x1e1b4b, 1).fillRect(-86, -50, 172, 18)
    // Marquee.
    g.fillStyle(0x7c3aed, 1).fillRoundedRect(-66, -76, 132, 30, 8)
    label(scene, c, 'ARCADE', -61, '#fef08a')
    // Two game cabinets seen through the glass.
    g.fillStyle(0x0f172a, 1).fillRect(-66, -24, 132, 60)
    for (const x of [-40, 20]) {
      g.fillStyle(0xdb2777, 1).fillRect(x - 12, -16, 32, 46)
      g.fillStyle(0x22d3ee, 1).fillRect(x - 6, -10, 20, 16)
      g.fillStyle(0xfacc15, 1)
        .fillCircle(x, 16, 3)
        .fillCircle(x + 8, 16, 3)
    }
    g.fillStyle(0x1e1b4b, 1).fillRect(-14, 40, 28, 30)
    if (level >= 2) {
      g.lineStyle(3, 0x22d3ee, 0.9).strokeRect(-80, -40, 160, 110)
      g.lineStyle(3, 0xf472b6, 0.9).strokeRoundedRect(-66, -76, 132, 30, 8)
    }
    if (level >= 3) {
      g.fillStyle(0x22d3ee, 0.15).fillRect(-90, -50, 180, 126)
      sparkle(g, -78, -80, 9)
      sparkle(g, 80, -76, 7)
    }
    // Marquee bulbs that chase.
    const bulbs = Array.from({ length: 10 }, (_, i) =>
      dot(scene, c, -60 + i * 13.3, -82, 2.5, 0xfef08a),
    )
    c.setData('bulbs', bulbs)
    return c
  },
  idle(c, t, reduced) {
    const bulbs = c.getData('bulbs') as GameObjects.Arc[]
    const lit = Math.floor(t / 150) % 3
    bulbs.forEach((b, i) => b.setAlpha(reduced || i % 3 === lit ? 1 : 0.3))
  },
}

const lighthouse: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 200)
    shadow(g, 170, 88)
    // Rocks.
    g.fillStyle(0x57534e, 1).fillCircle(-40, 76, 26).fillCircle(30, 78, 30).fillCircle(-4, 70, 22)
    g.fillStyle(0x78716c, 1).fillCircle(-30, 70, 14).fillCircle(36, 70, 14)
    // Striped tower, wider at the bottom.
    const stripes = 5
    for (let i = 0; i < stripes; i++) {
      const y0 = 52 - i * 22
      const y1 = y0 - 22
      const w0 = 30 - i * 3
      const w1 = 30 - (i + 1) * 3
      g.fillStyle(i % 2 ? 0xffffff : 0xdc2626, 1)
      fillPolygon(g, [
        { x: -w0, y: y0 },
        { x: w0, y: y0 },
        { x: w1, y: y1 },
        { x: -w1, y: y1 },
      ])
    }
    // Lamp room.
    g.fillStyle(0x1f2937, 1).fillRect(-20, -62, 40, 6)
    g.fillStyle(0xfef08a, 1).fillRect(-14, -84, 28, 22)
    g.lineStyle(2, 0x1f2937, 1).strokeRect(-14, -84, 28, 22).lineBetween(0, -84, 0, -62)
    g.fillStyle(0x1f2937, 1).fillTriangle(-18, -84, 18, -84, 0, -98)
    if (level >= 2) {
      // Keeper's cottage.
      g.fillStyle(0xf5f5f4, 1).fillRect(36, 20, 44, 36)
      g.fillStyle(0x1d4ed8, 1).fillTriangle(30, 22, 86, 22, 58, 2)
      g.fillStyle(0x7dd3fc, 1).fillRect(46, 30, 12, 12)
    }
    if (level >= 3) {
      g.fillStyle(0xfef08a, 0.3).fillCircle(0, -73, 30)
      sparkle(g, -50, -80, 9)
    }
    const beam = scene.add.graphics()
    beam.fillStyle(0xfef9c3, 0.3)
    fillPolygon(beam, [
      { x: 0, y: 0 },
      { x: 140, y: -26 },
      { x: 140, y: 26 },
    ])
    beam.setPosition(0, -73)
    c.add(beam)
    c.setData('beam', beam)
    return c
  },
  idle(c, t, reduced) {
    const beam = c.getData('beam') as GameObjects.Graphics
    // A turning beam: seen from the side it sweeps and shrinks as it points away.
    const a = reduced ? 0 : t / 900
    beam.scaleX = Math.cos(a)
    beam.setAlpha(reduced ? 0.8 : 0.4 + 0.6 * Math.abs(Math.cos(a)))
  },
}

const treasureVault: BuildingArt = {
  size: 'large',
  build(scene, level) {
    const { c, g } = start(scene, 300, 220)
    shadow(g, 290, 98)
    // A stone vault half buried in sand.
    g.fillStyle(0x57534e, 1).fillRoundedRect(-130, -70, 260, 160, { tl: 60, tr: 60, bl: 0, br: 0 })
    g.fillStyle(0x78716c, 1).fillRoundedRect(-118, -58, 236, 148, { tl: 52, tr: 52, bl: 0, br: 0 })
    g.lineStyle(2, 0x57534e, 0.6)
    for (let y = -30; y < 90; y += 24) g.lineBetween(-118, y, 118, y)
    // Round vault door.
    g.fillStyle(0x9ca3af, 1).fillCircle(0, 20, 52)
    g.fillStyle(0xd1d5db, 1).fillCircle(0, 20, 44)
    g.lineStyle(4, 0x6b7280, 1).strokeCircle(0, 20, 30)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      g.lineBetween(
        Math.cos(a) * 10,
        20 + Math.sin(a) * 10,
        Math.cos(a) * 30,
        20 + Math.sin(a) * 30,
      )
    }
    g.fillStyle(0x6b7280, 1).fillCircle(0, 20, 9)
    // Gold piles either side.
    const gold = (x: number, n: number) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle(i % 3 ? 0xfacc15 : 0xeab308, 1).fillCircle(
          x + ((i * 13) % 40) - 20,
          86 - Math.floor(i / 3) * 8,
          7,
        )
      }
    }
    gold(-92, level >= 2 ? 12 : 6)
    gold(92, level >= 2 ? 12 : 6)
    if (level >= 2) {
      for (const [x, y, col] of [
        [-80, 56, 0xef4444],
        [96, 60, 0x22c55e],
        [-104, 66, 0x3b82f6],
      ] as const) {
        g.fillStyle(col, 1).fillTriangle(x - 6, y, x + 6, y, x, y + 10)
        g.fillStyle(col, 1).fillTriangle(x - 6, y, x + 6, y, x, y - 5)
      }
    }
    if (level >= 3) {
      g.fillStyle(0xfacc15, 0.18).fillCircle(0, 20, 80)
      sparkle(g, -60, -60, 10)
      sparkle(g, 64, -50, 8)
    }
    const glint = scene.add.graphics()
    sparkle(glint, 0, 0, 9, 0xffffff)
    glint.setPosition(-90, 70)
    c.add(glint)
    c.setData('glint', glint)
    return c
  },
  idle(c, t, reduced) {
    const glint = c.getData('glint') as GameObjects.Graphics
    const k = (t / 1800) % 1
    glint.setScale(reduced ? 0.8 : Math.max(0, Math.sin(k * Math.PI)))
    glint.x = Math.floor(t / 1800) % 2 ? 90 : -90
  },
}

const hammock: BuildingArt = {
  size: 'small',
  build(scene, level) {
    const { c, g } = start(scene, 110, 100)
    shadow(g, 90, 40)
    for (const x of [-44, 44]) {
      g.fillStyle(0x3f6212, 1).fillRect(x - 3, -40, 6, 80)
      g.fillStyle(0x65a30d, 1)
        .fillEllipse(x - 6, -36, 14, 30)
        .fillEllipse(x + 6, -26, 14, 30)
    }
    if (level >= 2) {
      g.fillStyle(0xfacc15, 1).fillCircle(-44, -44, 5).fillCircle(44, -40, 5)
    }
    if (level >= 3) sparkle(g, 0, -40, 8)
    const net = scene.add.graphics()
    net.lineStyle(2, 0x92400e, 1)
    net.beginPath().moveTo(-41, -10)
    for (let i = 0; i <= 10; i++) {
      const x = -41 + (82 * i) / 10
      net.lineTo(x, -10 + Math.sin((i / 10) * Math.PI) * 22)
    }
    net.strokePath()
    net.fillStyle(0xf97316, 1)
    for (let i = 1; i < 10; i += 2)
      net.fillCircle(-41 + (82 * i) / 10, -10 + Math.sin((i / 10) * Math.PI) * 22, 4)
    c.add(net)
    c.setData('net', net)
    return c
  },
  idle(c, t, reduced) {
    const net = c.getData('net') as GameObjects.Graphics
    net.y = reduced ? 0 : Math.sin(t / 900) * 3
  },
}

const kelpTreehouse: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 220)
    shadow(g, 120, 96)
    // A thick kelp stalk with a hut on top.
    g.fillStyle(0x3f6212, 1).fillRect(-10, -20, 20, 116)
    g.fillStyle(0x4d7c0f, 1).fillRect(-10, -20, 6, 116)
    // Ladder.
    g.lineStyle(2, 0x92400e, 1).lineBetween(16, -10, 16, 94).lineBetween(28, -10, 28, 94)
    for (let y = 0; y < 94; y += 12) g.lineBetween(16, y, 28, y)
    // Platform and hut.
    g.fillStyle(0x92400e, 1).fillRect(-60, -24, 120, 8)
    g.fillStyle(0xd6a35c, 1).fillRect(-46, -70, 92, 46)
    g.lineStyle(1.5, 0x92400e, 0.5)
    for (let x = -40; x < 46; x += 10) g.lineBetween(x, -70, x, -24)
    g.fillStyle(0x15803d, 1).fillTriangle(-58, -68, 58, -68, 0, -104)
    g.fillStyle(0x7dd3fc, 1).fillRect(-30, -58, 18, 16)
    g.fillStyle(0x7c2d12, 1).fillRect(10, -56, 18, 32)
    if (level >= 2) {
      g.lineStyle(1.5, 0x6b7280, 1).lineBetween(0, -104, 0, -126)
      g.fillStyle(0xf97316, 1).fillTriangle(0, -126, 22, -120, 0, -112)
    }
    if (level >= 3) {
      for (const x of [-56, 56]) {
        g.fillStyle(0xfff3a0, 0.3).fillCircle(x, -14, 12)
        g.fillStyle(0xfde68a, 1).fillCircle(x, -14, 5)
      }
      sparkle(g, -70, -90, 8)
    }
    const leaves = [-1, 1].map((side) => {
      const leaf = scene.add.graphics()
      leaf.fillStyle(0x65a30d, 1).fillEllipse(side * 22, 0, 40, 12)
      leaf.setPosition(0, 30)
      c.addAt(leaf, 0)
      return leaf
    })
    c.setData('leaves', leaves)
    return c
  },
  idle(c, t, reduced) {
    ;(c.getData('leaves') as GameObjects.Graphics[]).forEach((leaf, i) => {
      leaf.rotation = reduced ? 0 : Math.sin(t / 1100 + i * 2) * 0.15
    })
  },
}

const observatory: BuildingArt = {
  size: 'large',
  build(scene, level) {
    const { c, g } = start(scene, 300, 230)
    shadow(g, 280, 100)
    // A big white dome with its slit, then the base building drawn over its lower half.
    g.fillStyle(0xe2e8f0, 1).fillEllipse(0, -10, 170, 150)
    g.fillStyle(0xcbd5e1, 1)
    for (let i = -3; i <= 3; i++)
      g.fillRect(i * 22 - 1, -82 + Math.abs(i) * 6, 2, 72 - Math.abs(i) * 6)
    g.fillStyle(0x0f172a, 1).fillRect(-8, -84, 16, 74)
    g.fillStyle(0x1e3a8a, 1).fillRect(-110, -10, 220, 100)
    g.fillStyle(0x1e40af, 1).fillRect(-110, -10, 220, 10)
    for (const x of [-80, -40, 40, 80]) g.fillStyle(0xfef08a, 1).fillRect(x - 8, 20, 16, 22)
    g.fillStyle(0x0f172a, 1).fillRoundedRect(-14, 40, 28, 50, { tl: 14, tr: 14, bl: 0, br: 0 })
    if (level >= 2) {
      g.fillStyle(0xe2e8f0, 1).fillEllipse(110, -10, 60, 52)
      g.fillStyle(0x1e3a8a, 1).fillRect(80, -10, 60, 30)
      g.fillStyle(0x0f172a, 1).fillRect(106, -34, 8, 24)
    }
    // Stars above (more with level).
    const stars = level >= 3 ? 7 : level >= 2 ? 4 : 2
    for (let i = 0; i < stars; i++) sparkle(g, -120 + i * 40, -100 + (i % 2) * 18, 6 + (i % 3))
    const scope = scene.add.graphics()
    scope.fillStyle(0x94a3b8, 1).fillRect(0, -6, 66, 12)
    scope.fillStyle(0x64748b, 1).fillRect(56, -8, 12, 16)
    scope.setPosition(0, -70)
    c.add(scope)
    c.setData('scope', scope)
    return c
  },
  idle(c, t, reduced) {
    const scope = c.getData('scope') as GameObjects.Graphics
    scope.rotation = reduced ? -0.9 : -0.9 + Math.sin(t / 3000) * 0.35
  },
}

export const MISC: Record<string, BuildingArt> = {
  bench,
  'bubble-fountain': bubbleFountain,
  library,
  arcade,
  lighthouse,
  'treasure-vault': treasureVault,
  hammock,
  'kelp-treehouse': kelpTreehouse,
  observatory,
}
