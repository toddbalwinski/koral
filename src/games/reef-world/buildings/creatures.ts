import type { GameObjects, Scene } from 'phaser'
import { dot, shadow, sparkle, start } from '@/games/reef-world/buildings/kit'
import type { BuildingArt } from '@/games/reef-world/buildings/kit'
import { fillPolygon } from '@/games/reef-world/textures'

// The reef's original creatures and decor (free placement, no plot), redrawn for the world with
// shading, highlights and idle motion. Drawn around (0, 0) in about a 100-unit box; the base sits
// near y = 40. Level 2 adds a companion or more growth; level 3 adds glow and sparkles.

/** A plant part that sways from its base: a Graphics positioned at the root. */
function stem(scene: Scene, c: GameObjects.Container, x: number, y: number) {
  const g = scene.add.graphics()
  g.setPosition(x, y)
  c.add(g)
  return g
}

/** Gently rotates every part about its root, each a little out of step. */
function sway(parts: GameObjects.Graphics[], t: number, reduced: boolean, amount = 0.12) {
  parts.forEach((p, i) => (p.rotation = reduced ? 0 : Math.sin(t / 1300 + i * 0.9) * amount))
}

/** A simple side-on fish facing right, drawn into its own Graphics (so idle can move and flip it). */
function fish(
  scene: Scene,
  c: GameObjects.Container,
  body: number,
  fin: number,
  size: number,
  extras?: (g: GameObjects.Graphics) => void,
) {
  const g = scene.add.graphics()
  g.fillStyle(fin, 1).fillTriangle(
    -size * 0.9,
    0,
    -size * 1.4,
    -size * 0.45,
    -size * 1.4,
    size * 0.45,
  )
  g.fillStyle(fin, 1).fillTriangle(
    -size * 0.2,
    -size * 0.45,
    size * 0.3,
    -size * 0.45,
    -size * 0.1,
    -size * 0.8,
  )
  g.fillStyle(body, 1).fillEllipse(0, 0, size * 2, size * 1.1)
  extras?.(g)
  g.fillStyle(0xffffff, 1).fillCircle(size * 0.55, -size * 0.12, size * 0.18)
  g.fillStyle(0x0b1324, 1).fillCircle(size * 0.6, -size * 0.12, size * 0.09)
  g.fillStyle(0xffffff, 0.35).fillEllipse(-size * 0.1, -size * 0.25, size * 0.9, size * 0.2)
  c.add(g)
  return g
}

/** Swims a fish in a small lazy loop, flipping to face where it is going. */
function swimLoop(
  g: GameObjects.Graphics,
  t: number,
  reduced: boolean,
  r: number,
  phase = 0,
  y0 = 0,
) {
  if (reduced) {
    g.setPosition(0, y0).setScale(1, 1)
    return
  }
  const a = t / 1800 + phase
  g.setPosition(Math.cos(a) * r, y0 + Math.sin(a * 2) * r * 0.25)
  g.scaleX = -Math.sin(a) >= 0 ? 1 : -1
}

const seagrass: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 100, 110)
    shadow(g, 60, 42)
    const blades = level >= 2 ? 7 : 5
    const parts: GameObjects.Graphics[] = []
    for (let i = 0; i < blades; i++) {
      const p = stem(scene, c, -24 + (48 * i) / (blades - 1), 42)
      const h = 50 + ((i * 17) % 30)
      p.fillStyle(i % 2 ? 0x16a34a : 0x22c55e, 1)
      fillPolygon(p, [
        { x: -4, y: 0 },
        { x: 4, y: 0 },
        { x: 3, y: -h * 0.6 },
        { x: 0, y: -h },
        { x: -3, y: -h * 0.6 },
      ])
      p.fillStyle(0x86efac, 0.6).fillRect(-1, -h * 0.8, 1.5, h * 0.7)
      if (level >= 3) p.fillStyle(0xfef08a, 0.9).fillCircle(0, -h, 2.5)
      parts.push(p)
    }
    if (level >= 3) sparkle(g, 26, -40, 7)
    c.setData('parts', parts)
    return c
  },
  idle: (c, t, reduced) => sway(c.getData('parts') as GameObjects.Graphics[], t, reduced, 0.16),
}

const brainCoral: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 100, 80)
    shadow(g, 90, 34)
    const dome = (x: number, w: number, h: number) => {
      g.fillStyle(0xdb2777, 1).fillEllipse(x, 30 - h / 2, w, h)
      g.fillStyle(0xf472b6, 1).fillEllipse(x - w * 0.08, 28 - h / 2, w * 0.86, h * 0.82)
      g.lineStyle(2, 0xbe185d, 0.8)
      for (let row = 0; row < 3; row++) {
        const y = 30 - h * 0.25 - row * h * 0.2
        g.beginPath().moveTo(x - w * 0.35, y)
        for (let k = 0; k <= 8; k++)
          g.lineTo(x - w * 0.35 + (w * 0.7 * k) / 8, y + Math.sin(k * 1.6 + row) * 3)
        g.strokePath()
      }
      g.fillStyle(0xffffff, 0.3).fillEllipse(x - w * 0.18, 30 - h * 0.8, w * 0.3, h * 0.14)
    }
    if (level >= 2) dome(32, 40, 30)
    dome(-4, 76, 54)
    if (level >= 3) {
      g.fillStyle(0xfbcfe8, 0.3).fillEllipse(-4, 4, 96, 70)
      sparkle(g, 30, -30, 7)
    }
    return c
  },
}

const clownfish: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 110, 100)
    shadow(g, 70, 42)
    if (level >= 2) {
      // Its anemone home.
      for (let i = 0; i < 9; i++) {
        const x = -24 + i * 6
        g.fillStyle(i % 2 ? 0xc084fc : 0xa855f7, 1).fillRoundedRect(
          x - 2.5,
          14 - (i % 3) * 4,
          5,
          28,
          2.5,
        )
        g.fillStyle(0xf5d0fe, 1).fillCircle(x, 14 - (i % 3) * 4, 3)
      }
    }
    const bands = (s: number) => (f: GameObjects.Graphics) => {
      for (const x of [-0.5, 0.15, 0.7]) {
        f.fillStyle(0x111827, 1).fillEllipse(x * s, 0, s * 0.34, s * (x === 0.7 ? 0.7 : 1.05))
        f.fillStyle(0xffffff, 1).fillEllipse(x * s, 0, s * 0.22, s * (x === 0.7 ? 0.62 : 0.97))
      }
    }
    const a = fish(scene, c, 0xf97316, 0xea580c, 18, bands(18))
    const fishes = [a]
    if (level >= 3) fishes.push(fish(scene, c, 0xf97316, 0xea580c, 12, bands(12)))
    if (level >= 3) sparkle(g, -36, -30, 7)
    c.setData('fish', fishes)
    return c
  },
  idle(c, t, reduced) {
    ;(c.getData('fish') as GameObjects.Graphics[]).forEach((f, i) =>
      swimLoop(f, t, reduced, 22, i * 2.5, -14 + i * 8),
    )
  },
}

const starfish: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 100, 90)
    shadow(g, 60, 30)
    const star = (x: number, y: number, r: number, colour: number, rot: number) => {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const a = rot + (i / 10) * Math.PI * 2 - Math.PI / 2
        const rr = i % 2 ? r * 0.42 : r
        return { x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr }
      })
      g.fillStyle(colour, 1)
      fillPolygon(g, pts)
      g.fillStyle(0xffffff, 0.45)
      for (let i = 0; i < 5; i++) {
        const a = rot + (i / 5) * Math.PI * 2 - Math.PI / 2
        g.fillCircle(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, 2.2)
      }
      g.fillCircle(x, y, 2.5)
    }
    if (level >= 2) star(28, 22, 14, 0xa855f7, 0.4)
    star(0, 8, 30, 0xf97316, 0)
    if (level >= 3) sparkle(g, -30, -26, 8)
    return c
  },
}

const staghornCoral: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 110, 110)
    shadow(g, 70, 44)
    const branch = (x: number, y: number, a: number, len: number, depth: number) => {
      const x2 = x + Math.cos(a) * len
      const y2 = y + Math.sin(a) * len
      g.lineStyle(8 - depth * 2, depth % 2 ? 0xfdba74 : 0xfb923c, 1).lineBetween(x, y, x2, y2)
      if (depth >= (level >= 2 ? 3 : 2)) {
        g.fillStyle(level >= 3 ? 0xfef08a : 0xffedd5, 1).fillCircle(x2, y2, 3)
        return
      }
      branch(x2, y2, a - 0.45, len * 0.75, depth + 1)
      branch(x2, y2, a + 0.4, len * 0.7, depth + 1)
    }
    branch(0, 42, -Math.PI / 2, 30, 0)
    branch(-10, 42, -Math.PI / 2 - 0.5, 22, 1)
    branch(10, 42, -Math.PI / 2 + 0.5, 22, 1)
    if (level >= 3) sparkle(g, 32, -36, 7)
    return c
  },
}

const blueTang: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 110, 90)
    const marks = (s: number) => (f: GameObjects.Graphics) => {
      f.fillStyle(0x1e1b4b, 1).fillEllipse(-s * 0.1, -s * 0.15, s * 1.3, s * 0.32)
      f.fillStyle(0xfacc15, 1).fillTriangle(-s * 0.9, 0, -s * 1.4, -s * 0.45, -s * 1.4, s * 0.45)
    }
    const fishes = [fish(scene, c, 0x2563eb, 0x1d4ed8, 18, marks(18))]
    if (level >= 2) fishes.push(fish(scene, c, 0x2563eb, 0x1d4ed8, 13, marks(13)))
    if (level >= 3) sparkle(g, 30, -30, 7)
    c.setData('fish', fishes)
    return c
  },
  idle(c, t, reduced) {
    ;(c.getData('fish') as GameObjects.Graphics[]).forEach((f, i) =>
      swimLoop(f, t * 1.2, reduced, 28, i * 3, -6 + i * 14),
    )
  },
}

const kelp: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 100, 150)
    shadow(g, 50, 64)
    const stalks = level >= 2 ? 3 : 2
    const parts: GameObjects.Graphics[] = []
    for (let i = 0; i < stalks; i++) {
      const p = stem(scene, c, -16 + i * 16, 64)
      const h = 110 + i * 14
      p.lineStyle(4, 0x854d0e, 1).lineBetween(0, 0, 0, -h)
      for (let k = 1; k < 6; k++) {
        const y = -(h * k) / 6
        const side = k % 2 ? 1 : -1
        p.fillStyle(k % 2 ? 0xa16207 : 0xca8a04, 1).fillEllipse(side * 11, y, 22, 9)
        p.fillStyle(0xfacc15, 1).fillCircle(side * 3, y + 2, 2.5) // float bulb
      }
      if (level >= 3) p.fillStyle(0xfef08a, 0.5).fillCircle(0, -h, 6)
      parts.push(p)
    }
    if (level >= 3) sparkle(g, 28, -60, 7)
    c.setData('parts', parts)
    return c
  },
  idle: (c, t, reduced) => sway(c.getData('parts') as GameObjects.Graphics[], t, reduced, 0.1),
}

const seaFan: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 110, 120)
    shadow(g, 50, 50)
    const fan = stem(scene, c, 0, 50)
    const colour = level >= 3 ? 0xe879f9 : 0xc026d3
    // Fan ribs radiating from the base, cross-hatched.
    fan.lineStyle(3, colour, 1)
    const ribs = level >= 2 ? 9 : 7
    const tips: { x: number; y: number }[] = []
    for (let i = 0; i < ribs; i++) {
      const a = -Math.PI / 2 + (i / (ribs - 1) - 0.5) * 1.6
      const tip = { x: Math.cos(a) * 80, y: Math.sin(a) * 80 }
      tips.push(tip)
      fan.lineBetween(0, 0, tip.x, tip.y)
    }
    fan.lineStyle(1.5, colour, 0.7)
    for (const r of [0.35, 0.55, 0.75, 0.95]) {
      fan.beginPath().moveTo(tips[0].x * r, tips[0].y * r)
      for (const tip of tips.slice(1)) fan.lineTo(tip.x * r, tip.y * r)
      fan.strokePath()
    }
    if (level >= 3) sparkle(g, 40, -60, 7)
    c.setData('parts', [fan])
    return c
  },
  idle: (c, t, reduced) => sway(c.getData('parts') as GameObjects.Graphics[], t, reduced, 0.08),
}

const seahorse: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 90, 120)
    const horse = (scale: number, colour: number) => {
      const h = scene.add.graphics()
      h.fillStyle(colour, 1)
      // Body: a chain of shrinking circles curling into a tail.
      const pts = [
        [0, -30, 11],
        [2, -18, 12],
        [3, -6, 11],
        [1, 5, 9],
        [-3, 14, 7],
        [-6, 21, 5],
        [-4, 27, 4],
        [1, 28, 3],
      ]
      for (const [x, y, r] of pts) h.fillCircle(x * scale, y * scale, r * scale)
      h.fillEllipse(-1 * scale, -42 * scale, 18 * scale, 14 * scale) // head
      h.fillRect(5 * scale, -45 * scale, 12 * scale, 6 * scale) // snout
      h.fillTriangle(-6 * scale, -50 * scale, -2 * scale, -56 * scale, 2 * scale, -48 * scale) // crown
      h.fillStyle(0xffffff, 0.3)
      for (const [x, y] of [
        [4, -22],
        [5, -10],
        [3, 1],
      ])
        h.fillRect(x * scale, y * scale, 5 * scale, 2 * scale)
      h.fillStyle(0xfef3c7, 1).fillEllipse(-9 * scale, -16 * scale, 8 * scale, 14 * scale) // fin
      h.fillStyle(0x0b1324, 1).fillCircle(1 * scale, -43 * scale, 2.2 * scale)
      c.add(h)
      return h
    }
    const horses = [horse(1, 0xf59e0b)]
    if (level >= 2) horses.push(horse(0.65, 0xfb7185).setPosition(-30, 10))
    if (level >= 3) sparkle(g, 26, -48, 7)
    c.setData('horses', horses)
    return c
  },
  idle(c, t, reduced) {
    ;(c.getData('horses') as GameObjects.Graphics[]).forEach((h, i) => {
      h.y = (i ? 10 : 0) + (reduced ? 0 : Math.sin(t / 900 + i) * 6)
    })
  },
}

const minnows: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 120, 90)
    const count = level >= 2 ? 9 : 6
    const school = Array.from({ length: count }, (_, i) => {
      const m = scene.add.graphics()
      m.fillStyle(0xcbd5e1, 1).fillEllipse(0, 0, 14, 6)
      m.fillStyle(0x94a3b8, 1).fillTriangle(-6, 0, -11, -4, -11, 4)
      m.fillStyle(0xffffff, 0.6).fillRect(-4, -1.5, 8, 1)
      m.fillStyle(0x0b1324, 1).fillCircle(4, -1, 1)
      m.setData('i', i)
      c.add(m)
      return m
    })
    if (level >= 3) sparkle(g, 0, -34, 8, 0xffffff)
    c.setData('school', school)
    return c
  },
  idle(c, t, reduced) {
    const school = c.getData('school') as GameObjects.Graphics[]
    school.forEach((m, i) => {
      const a = (reduced ? 0 : t / 1500) + (i / school.length) * Math.PI * 2
      const r = 26 + (i % 3) * 8
      m.setPosition(Math.cos(a) * r, Math.sin(a) * r * 0.45)
      m.rotation = a + Math.PI / 2
    })
  },
}

const octopus: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 120, 110)
    shadow(g, 80, 42)
    const body = scene.add.graphics()
    const purple = level >= 3 ? 0xc084fc : 0xa855f7
    // Tentacles curl out along the ground, with suckers.
    for (let i = 0; i < 6; i++) {
      const dir = i < 3 ? -1 : 1
      const spread = (i % 3) + 1
      body.lineStyle(7, purple, 1)
      body.beginPath().moveTo(dir * 6, 6)
      const pts: { x: number; y: number }[] = []
      for (let k = 1; k <= 6; k++) {
        const x = dir * (6 + k * 6 * spread * 0.5)
        const y = 6 + k * 5 - Math.sin(k * 0.9 + i) * 4
        pts.push({ x, y })
        body.lineTo(x, y)
      }
      body.strokePath()
      body.fillStyle(0xf5d0fe, 1)
      for (const p of pts.slice(1, 5)) body.fillCircle(p.x, p.y + 2, 1.6)
    }
    body.fillStyle(purple, 1).fillEllipse(0, -14, 52, 50)
    body.fillStyle(0xffffff, 0.3).fillEllipse(-8, -28, 18, 10)
    body.fillStyle(0xffffff, 1).fillCircle(-9, -6, 6).fillCircle(9, -6, 6)
    body.fillStyle(0x0b1324, 1).fillCircle(-8, -5, 3).fillCircle(10, -5, 3)
    if (level >= 2) {
      body.fillStyle(0x7e22ce, 1)
      for (const [x, y] of [
        [-12, -26],
        [6, -32],
        [14, -20],
      ])
        body.fillCircle(x, y, 3)
    }
    c.add(body)
    if (level >= 3) sparkle(g, 34, -40, 7)
    c.setData('body', body)
    return c
  },
  idle(c, t, reduced) {
    const body = c.getData('body') as GameObjects.Graphics
    body.y = reduced ? 0 : Math.sin(t / 800) * 4
    body.scaleX = reduced ? 1 : 1 + Math.sin(t / 400) * 0.03
  },
}

const seaTurtle: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 130, 100)
    const turtle = scene.add.graphics()
    // Flippers, head, then the shell with a plate pattern.
    turtle.fillStyle(0x65a30d, 1)
    turtle.fillEllipse(-26, -20, 30, 12).fillEllipse(-26, 20, 30, 12).fillEllipse(-36, 0, 12, 8)
    turtle.fillEllipse(36, 0, 22, 18)
    turtle.fillStyle(0x0b1324, 1).fillCircle(42, -3, 2.2)
    turtle.fillStyle(0x3f6212, 1).fillEllipse(0, 0, 64, 48)
    turtle.fillStyle(0x4d7c0f, 1).fillEllipse(0, -1, 56, 40)
    turtle.lineStyle(2, 0x365314, 1)
    const hex = (x: number, y: number, r: number) => {
      turtle.beginPath()
      for (let k = 0; k <= 6; k++) {
        const a = (k / 6) * Math.PI * 2
        turtle[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      turtle.strokePath()
    }
    hex(0, 0, 9)
    for (let k = 0; k < 6; k++)
      hex(Math.cos((k / 6) * Math.PI * 2) * 17, Math.sin((k / 6) * Math.PI * 2) * 12, 6)
    turtle.fillStyle(0xffffff, 0.25).fillEllipse(-6, -10, 26, 8)
    const front = scene.add.graphics()
    front.fillStyle(0x65a30d, 1).fillEllipse(14, -24, 30, 12).fillEllipse(14, 24, 30, 12)
    c.add([front, turtle])
    if (level >= 2) {
      // A little one following.
      const baby = scene.add.graphics()
      baby.fillStyle(0x65a30d, 1).fillEllipse(-50, 30, 10, 6).fillEllipse(-30, 30, 8, 6)
      baby.fillStyle(0x4d7c0f, 1).fillEllipse(-40, 30, 20, 14)
      c.add(baby)
    }
    if (level >= 3) sparkle(g, 40, -34, 8)
    c.setData('turtle', turtle)
    c.setData('front', front)
    return c
  },
  idle(c, t, reduced) {
    const turtle = c.getData('turtle') as GameObjects.Graphics
    const front = c.getData('front') as GameObjects.Graphics
    turtle.y = reduced ? 0 : Math.sin(t / 1400) * 5
    front.y = turtle.y
    front.scaleY = reduced ? 1 : 0.7 + Math.abs(Math.sin(t / 700)) * 0.3
  },
}

const treasureChest: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 110, 90)
    shadow(g, 90, 34)
    // Gold spilling out in front.
    for (let i = 0; i < (level >= 2 ? 10 : 5); i++) {
      g.fillStyle(i % 2 ? 0xfacc15 : 0xeab308, 1).fillCircle(-30 + i * 7, 32 + (i % 3) * 2, 5)
    }
    g.fillStyle(0x78350f, 1).fillRect(-30, 0, 60, 30)
    g.fillStyle(0x92400e, 1).fillRect(-30, 4, 60, 4).fillRect(-30, 18, 60, 4)
    g.fillStyle(0xeab308, 1).fillRect(-32, 0, 4, 30).fillRect(28, 0, 4, 30).fillRect(-4, 6, 8, 10)
    // Open lid, tilted back, and gold inside.
    g.fillStyle(0xfacc15, 1).fillEllipse(0, 0, 54, 12)
    g.fillStyle(0x78350f, 1)
    fillPolygon(g, [
      { x: -30, y: 0 },
      { x: 30, y: 0 },
      { x: 34, y: -24 },
      { x: -26, y: -28 },
    ])
    g.fillStyle(0xeab308, 1)
    fillPolygon(g, [
      { x: -30, y: 0 },
      { x: -26, y: -28 },
      { x: -22, y: -28 },
      { x: -26, y: 0 },
    ])
    if (level >= 3) {
      g.fillStyle(0xfacc15, 0.25).fillCircle(0, 4, 40)
      sparkle(g, 26, -34, 8)
    }
    const glint = scene.add.graphics()
    sparkle(glint, 0, 0, 6, 0xffffff)
    glint.setPosition(-10, -2)
    c.add(glint)
    c.setData('glint', glint)
    return c
  },
  idle(c, t, reduced) {
    const glint = c.getData('glint') as GameObjects.Graphics
    glint.setScale(reduced ? 0.8 : Math.max(0, Math.sin((t / 1300) * Math.PI)))
  },
}

const sandcastle: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 120, 110)
    shadow(g, 100, 40)
    const sand = 0xe9c98b
    const dark = 0xd4a95f
    const tower = (x: number, w: number, h: number) => {
      g.fillStyle(sand, 1).fillRect(x - w / 2, 40 - h, w, h)
      g.fillStyle(dark, 1).fillRect(x + w / 2 - 5, 40 - h, 5, h)
      for (let k = 0; k < 3; k++)
        g.fillStyle(sand, 1).fillRect(x - w / 2 + k * (w / 3) + 1, 40 - h - 7, w / 3 - 3, 7)
      g.fillStyle(0x78350f, 1).fillRoundedRect(x - 4, 40 - h + 12, 8, 10, {
        tl: 4,
        tr: 4,
        bl: 0,
        br: 0,
      })
    }
    g.fillStyle(sand, 1).fillRect(-40, 10, 80, 30)
    g.fillStyle(0x78350f, 1).fillRoundedRect(-8, 20, 16, 20, { tl: 8, tr: 8, bl: 0, br: 0 })
    tower(-34, 22, 52)
    tower(34, 22, 52)
    if (level >= 2) tower(0, 26, 70)
    for (const [x, y] of [
      [-20, 30],
      [16, 34],
      [-30, 20],
    ])
      g.fillStyle(0xfef3c7, 1).fillCircle(x, y, 2) // shells
    if (level >= 3) sparkle(g, -44, -36, 8)
    const flags = [-34, 34, ...(level >= 2 ? [0] : [])].map((x) => {
      const top = 40 - (x === 0 ? 70 : 52) - 7
      g.lineStyle(1.5, 0x6b7280, 1).lineBetween(x, top, x, top - 18)
      const f = scene.add.graphics()
      f.fillStyle(x === 0 ? 0x3b82f6 : 0xef4444, 1).fillTriangle(0, 0, 14, 4, 0, 8)
      f.setPosition(x, top - 18)
      c.add(f)
      return f
    })
    c.setData('flags', flags)
    return c
  },
  idle(c, t, reduced) {
    ;(c.getData('flags') as GameObjects.Graphics[]).forEach((f, i) => {
      f.scaleX = reduced ? 1 : 0.75 + Math.abs(Math.sin(t / 300 + i)) * 0.25
    })
  },
}

const shipwreck: BuildingArt = {
  size: null,
  build(scene, level) {
    const { c, g } = start(scene, 170, 130)
    shadow(g, 160, 50)
    // A tilted hull, half sunk.
    g.fillStyle(0x57301a, 1)
    fillPolygon(g, [
      { x: -80, y: 10 },
      { x: 70, y: -4 },
      { x: 60, y: 44 },
      { x: -60, y: 50 },
    ])
    g.fillStyle(0x7c4a2a, 1)
    fillPolygon(g, [
      { x: -80, y: 10 },
      { x: 70, y: -4 },
      { x: 68, y: 4 },
      { x: -78, y: 18 },
    ])
    g.lineStyle(2, 0x3f1f0e, 0.8)
    for (const k of [0.3, 0.55, 0.8])
      g.lineBetween(-80 + 10 * k, 10 + 40 * k, 70 - 10 * k, -4 + 48 * k)
    for (const x of [-40, -10, 20]) {
      g.fillStyle(0x3f1f0e, 1).fillCircle(x, 22 - x * 0.08, 6)
      g.fillStyle(0x0e7490, 1).fillCircle(x, 22 - x * 0.08, 4)
    }
    // A broken hole, the mast and a torn sail.
    g.fillStyle(0x1c0f07, 1)
    fillPolygon(g, [
      { x: 34, y: 14 },
      { x: 50, y: 10 },
      { x: 46, y: 30 },
      { x: 36, y: 26 },
    ])
    g.fillStyle(0x3f1f0e, 1)
    fillPolygon(g, [
      { x: -8, y: 4 },
      { x: -2, y: 4 },
      { x: 14, y: -76 },
      { x: 8, y: -76 },
    ])
    g.fillStyle(0xe7e5e4, 0.9)
    fillPolygon(g, [
      { x: 10, y: -66 },
      { x: 52, y: -50 },
      { x: 40, y: -36 },
      { x: 46, y: -24 },
      { x: 4, y: -20 },
    ])
    if (level >= 2) {
      // Seaweed grown over the hull, and a barrel.
      g.fillStyle(0x15803d, 1).fillEllipse(-60, 14, 20, 8).fillEllipse(30, 0, 16, 6)
      g.fillStyle(0x92400e, 1).fillRoundedRect(-84, 30, 18, 22, 4)
      g.lineStyle(2, 0x6b7280, 1).lineBetween(-84, 36, -66, 36).lineBetween(-84, 46, -66, 46)
    }
    if (level >= 3) {
      g.fillStyle(0xfacc15, 0.3).fillCircle(42, 22, 18)
      sparkle(g, 42, 22, 9)
      sparkle(g, -50, -40, 7)
    }
    const bubbles = [0, 1, 2].map((i) => dot(scene, c, 42, 18, 3 + i, 0xe0f2fe, 0.8))
    c.setData('bubbles', bubbles)
    return c
  },
  idle(c, t, reduced) {
    ;(c.getData('bubbles') as GameObjects.Arc[]).forEach((b, i) => {
      const p = reduced ? 0.2 : (t / 2400 + i / 3) % 1
      b.y = 18 - p * 90
      b.x = 42 + Math.sin(p * 7 + i) * 6
      b.setAlpha(reduced ? 0.6 : 0.85 * (1 - p))
    })
  },
}

export const CREATURES: Record<string, BuildingArt> = {
  seagrass,
  'brain-coral': brainCoral,
  clownfish,
  starfish,
  'staghorn-coral': staghornCoral,
  'blue-tang': blueTang,
  kelp,
  'sea-fan': seaFan,
  seahorse,
  minnows,
  octopus,
  'sea-turtle': seaTurtle,
  'treasure-chest': treasureChest,
  sandcastle,
  shipwreck,
}
