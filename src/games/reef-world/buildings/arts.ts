import type { GameObjects } from 'phaser'
import { dot, shadow, sparkle, start } from '@/games/reef-world/buildings/kit'
import type { BuildingArt } from '@/games/reef-world/buildings/kit'
import { fillPolygon } from '@/games/reef-world/textures'

// Arts Reef: colourful, playful. Same drawing rules as sports.ts.

const paintingStudio: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 170)
    shadow(g, 180, 70)
    // The studio: cream walls, a big window, a red roof.
    g.fillStyle(0xfef3c7, 1).fillRect(-80, -30, 110, 100)
    g.fillStyle(0xdc2626, 1)
    fillPolygon(g, [
      { x: -90, y: -28 },
      { x: -25, y: -76 },
      { x: 40, y: -28 },
    ])
    g.fillStyle(0xb91c1c, 1)
    fillPolygon(g, [
      { x: -25, y: -76 },
      { x: 40, y: -28 },
      { x: 30, y: -28 },
      { x: -25, y: -66 },
    ])
    g.fillStyle(0x7dd3fc, 1).fillRect(-66, -14, 56, 40)
    g.lineStyle(3, 0x92400e, 1).strokeRect(-66, -14, 56, 40).lineBetween(-38, -14, -38, 26)
    g.fillStyle(0x92400e, 1).fillRect(-6, 20, 22, 50) // door
    g.fillStyle(0xfacc15, 1).fillCircle(11, 46, 2.5)
    // Paint splats on the ground.
    for (const [x, y, colour] of [
      [-70, 66, 0xec4899],
      [50, 64, 0x3b82f6],
      [10, 74, 0x22c55e],
    ] as const) {
      g.fillStyle(colour, 0.85).fillEllipse(x, y, 18, 7)
    }
    // An easel with a canvas.
    const easel = (x: number, colours: number[]) => {
      g.lineStyle(3, 0x92400e, 1)
      g.lineBetween(x - 14, 64, x, -10)
        .lineBetween(x + 14, 64, x, -10)
        .lineBetween(x, 64, x, 20)
      g.fillStyle(0xffffff, 1).fillRect(x - 20, -6, 40, 34)
      g.lineStyle(2, 0x78350f, 1).strokeRect(x - 20, -6, 40, 34)
      colours.forEach((col, i) =>
        g.fillStyle(col, 1).fillCircle(x - 10 + i * 10, 6 + (i % 2) * 8, 6),
      )
    }
    easel(66, [0xf97316, 0x3b82f6, 0xfacc15])
    if (level >= 2) {
      easel(-56, [0x22c55e, 0xec4899, 0x8b5cf6])
      // Bunting across the roof.
      for (let i = 0; i < 6; i++) {
        const x = -84 + i * 22
        g.fillStyle([0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6][i % 4], 1)
        g.fillTriangle(x, -34, x + 14, -34, x + 7, -22)
      }
    }
    if (level >= 3) {
      g.fillStyle(0xfff3a0, 0.22).fillCircle(66, 10, 34)
      sparkle(g, 40, -50, 9)
      sparkle(g, 84, -26, 7)
    }
    const brush = dot(scene, c, 56, 8, 3.5, 0x111827)
    c.setData('brush', brush)
    return c
  },
  idle(c, t, reduced) {
    const brush = c.getData('brush') as GameObjects.Arc
    brush.x = reduced ? 56 : 66 + Math.sin(t / 400) * 14
    brush.y = reduced ? 8 : 10 + Math.cos(t / 260) * 8
  },
}

const gallery: BuildingArt = {
  size: 'large',
  build(scene, level) {
    const { c, g } = start(scene, 300, 230)
    shadow(g, 290, 100)
    // Steps, floor, columns, pediment: a little museum.
    g.fillStyle(0xcbd5e1, 1).fillRect(-140, 78, 280, 14)
    g.fillStyle(0xe2e8f0, 1).fillRect(-128, 66, 256, 14)
    g.fillStyle(0xf8fafc, 1).fillRect(-118, -40, 236, 108)
    // Framed pictures on the back wall.
    const art = [0xf97316, 0x3b82f6, 0xec4899, 0x22c55e]
    art.forEach((col, i) => {
      const x = -100 + i * 58
      g.fillStyle(0xa16207, 1).fillRect(x - 2, -22, 36, 30)
      g.fillStyle(col, 1).fillRect(x + 2, -18, 28, 22)
      g.fillStyle(0xffffff, 0.5).fillCircle(x + 12, -10, 5)
    })
    g.fillStyle(0xe2e8f0, 1)
    for (let i = 0; i < 6; i++) {
      const x = -110 + i * 44
      g.fillRect(x - 7, -40, 14, 106)
      g.fillStyle(0xcbd5e1, 1)
        .fillRect(x - 9, -44, 18, 6)
        .fillRect(x - 9, 60, 18, 6)
      g.fillStyle(0xe2e8f0, 1)
    }
    g.fillStyle(0xf1f5f9, 1).fillRect(-130, -54, 260, 14)
    g.fillStyle(0xe2e8f0, 1)
    fillPolygon(g, [
      { x: -136, y: -54 },
      { x: 0, y: -100 },
      { x: 136, y: -54 },
    ])
    g.fillStyle(0x94a3b8, 1).fillCircle(0, -70, 10)
    if (level >= 2) {
      // Banners hanging from the roof, and a statue on the steps.
      for (const x of [-88, 88]) {
        g.fillStyle(0x7c3aed, 1).fillRect(x - 10, -40, 20, 44)
        g.fillTriangle(x - 10, 4, x + 10, 4, x, -4)
        g.fillStyle(0xfacc15, 1).fillCircle(x, -24, 5)
      }
      g.fillStyle(0x94a3b8, 1).fillRect(-150, 40, 22, 40)
      g.fillStyle(0xcbd5e1, 1).fillCircle(-139, 26, 12).fillRect(-146, 34, 14, 10)
    }
    if (level >= 3) {
      sparkle(g, -60, -90, 10)
      sparkle(g, 70, -84, 8)
      sparkle(g, 0, -116, 9)
    }
    // A spotlight that sweeps the facade.
    const beam = scene.add.graphics()
    beam.fillStyle(0xfff7c2, level >= 3 ? 0.28 : 0.16)
    fillPolygon(beam, [
      { x: 0, y: 0 },
      { x: -40, y: -170 },
      { x: 40, y: -170 },
    ])
    beam.setPosition(0, 96)
    c.addAt(beam, 0)
    c.setData('beam', beam)
    return c
  },
  idle(c, t, reduced) {
    const beam = c.getData('beam') as GameObjects.Graphics
    beam.rotation = reduced ? 0 : Math.sin(t / 1600) * 0.5
  },
}

const concertStage: BuildingArt = {
  size: 'large',
  build(scene, level) {
    const { c, g } = start(scene, 310, 240)
    shadow(g, 300, 98)
    // A band shell: purple dome behind a wooden stage.
    g.fillStyle(0x4c1d95, 1).fillEllipse(0, 10, 260, 220)
    g.fillStyle(0x6d28d9, 1).fillEllipse(0, 18, 220, 180)
    g.fillStyle(0x7c3aed, 1).fillEllipse(0, 26, 170, 140)
    g.fillStyle(0x92400e, 1).fillRect(-140, 50, 280, 44)
    g.fillStyle(0xb45309, 1).fillRect(-140, 50, 280, 8)
    // Speakers either side.
    for (const x of [-124, 124]) {
      g.fillStyle(0x111827, 1).fillRoundedRect(x - 16, -6, 32, 56, 4)
      g.fillStyle(0x374151, 1).fillCircle(x, 10, 10).fillCircle(x, 36, 7)
    }
    // A drum kit and a microphone.
    g.fillStyle(0xef4444, 1).fillEllipse(-40, 34, 46, 30)
    g.fillStyle(0xfef2f2, 1).fillEllipse(-40, 26, 42, 12)
    g.fillStyle(0xfacc15, 1).fillEllipse(-74, 10, 26, 6)
    g.lineStyle(2, 0x6b7280, 1).lineBetween(-74, 10, -74, 50).lineBetween(30, 50, 30, 4)
    g.fillStyle(0x1f2937, 1).fillCircle(30, 0, 5)
    if (level >= 2) {
      // A lighting rig with coloured lamps.
      g.fillStyle(0x6b7280, 1).fillRect(-120, -86, 240, 6)
      ;[0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6, 0xec4899].forEach((col, i) => {
        const x = -96 + i * 48
        g.fillStyle(col, 0.25).fillCircle(x, -74, 16)
        g.fillStyle(col, 1).fillCircle(x, -76, 6)
      })
    }
    if (level >= 3) {
      const shirts = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xec4899, 0x8b5cf6]
      for (let i = 0; i < 14; i++) {
        const x = -130 + i * 20
        g.fillStyle(shirts[i % 6], 1).fillRoundedRect(x - 6, 104, 12, 10, 4)
        g.fillStyle(0xf1c27d, 1).fillCircle(x, 100, 5)
      }
      sparkle(g, -90, -100, 9)
      sparkle(g, 100, -96, 8)
    }
    // Music notes that float up.
    const notes = [0, 1, 2].map((i) => {
      const n = scene.add.graphics()
      n.fillStyle(0xfef08a, 1).fillEllipse(0, 0, 10, 8).fillRect(3, -16, 2.5, 16)
      n.setPosition(-20 + i * 34, 0)
      c.add(n)
      return n
    })
    c.setData('notes', notes)
    return c
  },
  idle(c, t, reduced) {
    const notes = c.getData('notes') as GameObjects.Graphics[]
    notes.forEach((n, i) => {
      const p = reduced ? 0.4 : (t / 2200 + i / 3) % 1
      n.y = 10 - p * 110
      n.x = -20 + i * 34 + Math.sin(p * 6 + i) * 10
      n.setAlpha(reduced ? 0.8 : 1 - p)
    })
  },
}

export const ARTS: Record<string, BuildingArt> = {
  'painting-studio': paintingStudio,
  gallery,
  'concert-stage': concertStage,
}
