import type { GameObjects } from 'phaser'
import { dot, shadow, sparkle, start } from '@/games/reef-world/buildings/kit'
import { fillPolygon } from '@/games/reef-world/textures'
import type { BuildingArt } from '@/games/reef-world/buildings/kit'

// Sports Cove. Each is drawn centred on (0, 0) within its plot's footprint (large 360, medium 220,
// small 120). Level 2 adds detail; level 3 adds glow and sparkles.

const basketballCourt: BuildingArt = {
  size: 'large',
  build(scene, level) {
    const { c, g } = start(scene, 300, 220)
    shadow(g, 300, 102)
    g.fillStyle(0xb45f2a, 1).fillRoundedRect(-150, -100, 300, 190, 12)
    g.fillStyle(0xd98e4a, 1).fillRoundedRect(-144, -94, 288, 178, 8)
    g.lineStyle(1, 0xb45f2a, 0.35)
    for (let x = -130; x <= 130; x += 26) g.lineBetween(x, -94, x, 84)
    g.lineStyle(3, 0xffffff, 0.95)
    g.strokeRect(-130, -80, 260, 150).lineBetween(0, -80, 0, 70).strokeCircle(0, -5, 28)
    g.strokeRect(-130, -35, 48, 60).strokeRect(82, -35, 48, 60)
    for (const side of [-1, 1]) {
      g.fillStyle(0x9aa7b4, 1).fillRect(side * 138 - 2, -45, 4, 44)
      g.fillStyle(0xffffff, 1).fillRect(side * 128 - 2, -38, 4, 32)
      g.lineStyle(3, 0xf97316, 1).strokeEllipse(side * 119, -10, 14, 6)
    }
    if (level >= 2) {
      // Floodlights at the corners.
      for (const [x, y] of [
        [-146, -96],
        [146, -96],
        [-146, 84],
        [146, 84],
      ]) {
        g.fillStyle(0x6b7785, 1).fillRect(x - 2, y - 36, 4, 36)
        g.fillStyle(0xfff3a0, 0.22).fillCircle(x, y - 38, 22)
        g.fillStyle(0xfff3a0, 1).fillCircle(x, y - 38, 6)
      }
    }
    if (level >= 3) {
      // A crowd along the near edge, and sparkles over the court.
      const shirts = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e, 0xec4899, 0x8b5cf6]
      for (let i = 0; i < 15; i++) {
        const x = -140 + i * 20
        g.fillStyle(shirts[i % shirts.length], 1).fillRoundedRect(x - 6, 100, 12, 10, 4)
        g.fillStyle(0xf1c27d, 1).fillCircle(x, 96, 5)
      }
      sparkle(g, -60, -60, 10)
      sparkle(g, 70, -50, 8)
      sparkle(g, 10, 40, 7)
    }
    const ball = dot(scene, c, 0, -20, 7, 0xff7a1a)
    ball.setStrokeStyle(1.5, 0x7c2d12)
    c.setData('ball', ball)
    return c
  },
  idle(c, t, reduced) {
    const ball = c.getData('ball') as GameObjects.Arc
    ball.x = reduced ? 0 : Math.sin(t / 900) * 60
    ball.y = reduced ? -20 : -20 - Math.abs(Math.sin(t / 300)) * 34
  },
}

const swimLanes: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 130)
    shadow(g, 190, 60)
    g.fillStyle(0xe5e7eb, 1).fillRoundedRect(-95, -58, 190, 116, 10)
    g.fillStyle(0x38bdf8, 1).fillRoundedRect(-86, -49, 172, 98, 6)
    g.fillStyle(0x7dd3fc, 0.6)
    for (let i = 0; i < 6; i++) g.fillEllipse(-60 + i * 24, -40 + (i % 2) * 70, 22, 4)
    // Lane ropes: alternating red and white floats.
    for (const y of [-25, 0, 25]) {
      for (let x = -84; x < 84; x += 12) {
        g.fillStyle(Math.floor((x + 84) / 12) % 2 ? 0xffffff : 0xef4444, 1).fillCircle(
          x + 6,
          y,
          3.5,
        )
      }
    }
    if (level >= 2) {
      // Starting blocks at the left end.
      for (const y of [-37, -12, 13, 37]) {
        g.fillStyle(0x475569, 1).fillRect(-97, y - 6, 12, 12)
        g.fillStyle(0xf8fafc, 1).fillRect(-97, y - 6, 12, 3)
      }
    }
    if (level >= 3) {
      // Pennant flags and water sparkles.
      g.lineStyle(2, 0x475569, 1).lineBetween(-95, -58, 95, -58)
      for (let x = -85; x < 90; x += 20) {
        g.fillStyle(x % 40 ? 0xfacc15 : 0xec4899, 1).fillTriangle(x, -58, x + 10, -58, x + 5, -46)
      }
      sparkle(g, 40, -35, 7, 0xffffff)
      sparkle(g, -30, 30, 6, 0xffffff)
    }
    const swimmer = dot(scene, c, -70, -12, 5, 0xfde68a)
    c.setData('swimmer', swimmer)
    const wake = dot(scene, c, -76, -12, 8, 0xffffff, 0.45)
    c.setData('wake', wake)
    return c
  },
  idle(c, t, reduced) {
    const s = c.getData('swimmer') as GameObjects.Arc
    const w = c.getData('wake') as GameObjects.Arc
    const x = reduced ? -70 : -70 + ((t / 25) % 140)
    s.x = x
    w.x = x - 7
  },
}

const skateRamp: BuildingArt = {
  size: 'medium',
  build(scene, level) {
    const { c, g } = start(scene, 190, 130)
    shadow(g, 190, 58)
    g.fillStyle(0x64748b, 1).fillRect(-92, 40, 184, 12)
    // Two quarter-pipes facing each other: a vertical wall at the outer edge curving into the flat.
    const R = 54
    for (const side of [-1, 1]) {
      const outer = side * 90
      const cx = outer - side * R
      const curve = Array.from({ length: 13 }, (_, i) => {
        const phi = (i / 12) * (Math.PI / 2)
        return { x: cx + side * R * Math.cos(phi), y: 40 - R + R * Math.sin(phi) }
      })
      g.fillStyle(0x2563eb, 1)
      fillPolygon(g, [...curve, { x: outer, y: 40 }])
      g.lineStyle(3, 0x93c5fd, 1)
      g.beginPath().moveTo(curve[0].x, curve[0].y)
      for (const pt of curve.slice(1)) g.lineTo(pt.x, pt.y)
      g.strokePath()
      g.fillStyle(0x94a3b8, 1).fillRect(outer - 3 + side * 1, 40 - R - 4, 6, 6) // coping at the lip
    }
    g.fillStyle(0x475569, 1).fillRect(-26, 40, 52, 4)
    if (level >= 2) {
      // Graffiti stripes on the flat.
      g.fillStyle(0xfacc15, 1).fillRect(-20, 45, 14, 4)
      g.fillStyle(0xec4899, 1).fillRect(-4, 45, 14, 4)
      g.fillStyle(0x22c55e, 1).fillRect(12, 45, 12, 4)
    }
    if (level >= 3) {
      for (const x of [-86, 86]) {
        g.fillStyle(0xfff3a0, 0.22).fillCircle(x, -30, 20)
        sparkle(g, x, -30, 9)
      }
    }
    const board = dot(scene, c, 0, 36, 5, 0xef4444)
    c.setData('board', board)
    return c
  },
  idle(c, t, reduced) {
    const b = c.getData('board') as GameObjects.Arc
    const phase = reduced ? 0 : Math.sin(t / 700)
    b.x = phase * 60
    // Up the ramps at each end.
    b.y = 36 - Math.max(0, Math.abs(phase) - 0.6) * 60
  },
}

const beachBall: BuildingArt = {
  size: 'small',
  build(scene, level) {
    const { c, g } = start(scene, 100, 90)
    shadow(g, 70, 36)
    // Towel.
    g.fillStyle(0xfb7185, 1).fillRoundedRect(-45, 18, 90, 20, 4)
    g.fillStyle(0xffffff, 1)
    for (let x = -36; x < 40; x += 18) g.fillRect(x, 18, 8, 20)
    if (level >= 2) {
      g.fillStyle(0xfacc15, 1).fillCircle(32, -34, 8) // sun-hat
      g.lineStyle(2, 0xea580c, 1).lineBetween(32, -34, 32, 18)
    }
    if (level >= 3) {
      sparkle(g, -34, -30, 8)
      sparkle(g, 38, -10, 6)
    }
    const ball = scene.add.container(0, -4)
    const bg = scene.add.graphics()
    bg.fillStyle(0xffffff, 1).fillCircle(0, 0, 22)
    bg.fillStyle(0xef4444, 1).fillTriangle(0, 0, -22, -2, -16, -16)
    bg.fillStyle(0x3b82f6, 1).fillTriangle(0, 0, 18, -13, 22, 2)
    bg.fillStyle(0xfacc15, 1).fillTriangle(0, 0, -10, 20, 12, 18)
    bg.lineStyle(2, 0x0b2a4a, 0.4).strokeCircle(0, 0, 22)
    ball.add(bg)
    c.add(ball)
    c.setData('ball', ball)
    return c
  },
  idle(c, t, reduced) {
    const b = c.getData('ball') as GameObjects.Container
    b.y = reduced ? -4 : -4 - Math.abs(Math.sin(t / 420)) * 18
    b.rotation = reduced ? 0 : t / 700
  },
}

export const SPORTS: Record<string, BuildingArt> = {
  'basketball-court': basketballCourt,
  'swim-lanes': swimLanes,
  'skate-ramp': skateRamp,
  'beach-ball': beachBall,
}
