import type { Scene } from 'phaser'

// Puffer Launch's art: a sunlit lagoon, bucket-shaped sandcastles, a coral sling and a shaded
// puffer. Everything is painted once per game into canvas textures (real gradients, sand grain),
// so drawing it costs no more per frame than a plain sprite.

/** Transparent margin around each castle piece, so outlines aren't clipped. */
export const PAD = 3

export const ART = {
  lagoon: 'puffer-launch-lagoon',
  beam: 'puffer-launch-beam',
  puffer: 'puffer-launch-puffer',
  sling: 'puffer-launch-sling',
  keep: 'puffer-launch-keep',
  tower: 'puffer-launch-tower',
  cube: 'puffer-launch-cube',
  floor: 'puffer-launch-floor',
  block: 'puffer-launch-block',
  bubble: 'puffer-launch-bubble',
  hand: 'puffer-launch-hand',
} as const

export const flagKey = (rim: number) => `puffer-launch-flag-${rim.toString(16)}`

/** Castle pieces (without PAD): bottom width, top width and height of each bucket shape. */
export const PIECES = {
  keep: { w: 92, top: 82, h: 64 },
  tower: { w: 60, top: 54, h: 44 },
  cube: { w: 14, top: 13, h: 12 },
  /** A floor of the tower layout, and a block of the steps layout. */
  floor: { w: 128, top: 122, h: 58 },
  block: { w: 108, top: 102, h: 58 },
} as const

/** The flag texture: its pole stands at `poleX`, from the bottom of the texture. */
export const FLAG = { w: 38, h: 44, poleX: 6 }

/** The sling texture (drawn standing on its rock) and where its two prongs end. */
export const SLING = {
  w: 96,
  h: 112,
  tips: [
    { x: 26, y: 22 },
    { x: 70, y: 22 },
  ],
}

/** The hand's fingertip, as a fraction of its texture (its origin). */
export const HAND_TIP = { x: 24 / 64, y: 5 / 64 }

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2

function paint(scene: Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  if (scene.textures.exists(key)) return
  const texture = scene.textures.createCanvas(key, w, h)
  if (!texture) return
  draw(texture.getContext())
  texture.refresh()
}

/** A small repeatable random sequence, so the art looks the same every game. */
function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Paints every texture the game uses (each only once per game). */
export function paintPufferLaunch(
  scene: Scene,
  layout: { width: number; height: number; ground: number },
  rims: readonly number[],
) {
  paint(scene, ART.lagoon, layout.width, layout.height, (ctx) =>
    lagoon(ctx, layout.width, layout.height, layout.ground),
  )
  paint(scene, ART.beam, 150, 560, beam)
  paint(scene, ART.puffer, 72, 72, puffer)
  paint(scene, ART.sling, SLING.w, SLING.h, sling)
  for (const [key, piece, seed, extra] of [
    [ART.keep, PIECES.keep, 11, 'keep'],
    [ART.tower, PIECES.tower, 23, 'tower'],
    [ART.cube, PIECES.cube, 37, 'cube'],
    [ART.floor, PIECES.floor, 41, 'slab'],
    [ART.block, PIECES.block, 53, 'slab'],
  ] as const) {
    paint(scene, key, piece.w + PAD * 2, piece.h + PAD * 2, (ctx) =>
      bucket(ctx, piece, seed, extra),
    )
  }
  for (const rim of rims) paint(scene, flagKey(rim), FLAG.w, FLAG.h, (ctx) => flag(ctx, rim))
  paint(scene, ART.bubble, 20, 20, bubble)
  paint(scene, ART.hand, 64, 64, hand)
}

/** Sunlit water over reef silhouettes, and rippled sand with a few shells. */
function lagoon(ctx: Ctx, w: number, h: number, ground: number) {
  const rand = seeded(7)
  const water = ctx.createLinearGradient(0, 0, 0, ground)
  water.addColorStop(0, '#c6f3ef')
  water.addColorStop(0.3, '#86dcdf')
  water.addColorStop(0.7, '#43b6c6')
  water.addColorStop(1, '#2b9cb1')
  ctx.fillStyle = water
  ctx.fillRect(0, 0, w, ground + 20)

  // Light dancing on the water: loose wavy squiggles near the top.
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  for (let i = 0; i < 26; i++) {
    const x = rand() * w
    const y = 10 + rand() * 260
    const len = 24 + rand() * 40
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + len / 4, y - 5, x + len / 2, y)
    ctx.quadraticCurveTo(x + (len * 3) / 4, y + 5, x + len, y)
    ctx.stroke()
  }

  // Far reef, kelp, then the near reef with coral fans: three layers of depth.
  ridge(ctx, w, ground, ground - 92, 34, 'rgba(48,150,170,0.55)', rand)
  for (const x of [60, 250, 470, 690, 770]) kelp(ctx, x, ground - 40, 120 + rand() * 90, rand)
  ridge(ctx, w, ground, ground - 40, 22, 'rgba(26,118,140,0.6)', rand)
  for (const [x, size] of [
    [300, 46],
    [560, 34],
    [760, 52],
  ])
    fan(ctx, x, ground - 18, size, rand)

  // Sand, with a wavy, sunlit edge.
  const sand = ctx.createLinearGradient(0, ground - 10, 0, h)
  sand.addColorStop(0, '#fbe6ab')
  sand.addColorStop(0.35, '#f3d48e')
  sand.addColorStop(1, '#e2bc72')
  ctx.fillStyle = sand
  ctx.beginPath()
  ctx.moveTo(0, h)
  ctx.lineTo(0, ground - 6)
  for (let x = 0; x < w; x += 50) ctx.quadraticCurveTo(x + 25, ground - 12, x + 50, ground - 6)
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,252,236,0.8)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, ground - 6)
  for (let x = 0; x < w; x += 50) ctx.quadraticCurveTo(x + 25, ground - 12, x + 50, ground - 6)
  ctx.stroke()

  // Ripples in the sand, each with a lit edge.
  for (let i = 0; i < 26; i++) {
    const x = rand() * w
    const y = ground + 16 + rand() * (h - ground - 24)
    const len = 30 + rand() * 50
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(184,134,62,0.35)'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + len / 2, y - 6, x + len, y)
    ctx.stroke()
    ctx.lineWidth = 1
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.beginPath()
    ctx.moveTo(x, y - 2)
    ctx.quadraticCurveTo(x + len / 2, y - 8, x + len, y - 2)
    ctx.stroke()
  }
  grain(ctx, rand, 0, ground - 4, w, h - ground + 4, 1800)

  starfish(ctx, 42, ground + 40, 15)
  shell(ctx, 288, ground + 34, 11, '#ffc4c9')
  shell(ctx, 772, h - 20, 9, '#ffd9b0')
  pebble(ctx, 236, h - 22, 9)
  pebble(ctx, 20, h - 18, 6)
}

function ridge(
  ctx: Ctx,
  w: number,
  ground: number,
  base: number,
  amp: number,
  color: string,
  rand: () => number,
) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, ground + 10)
  let y = base
  ctx.lineTo(0, y)
  for (let x = 0; x < w; x += 70) {
    const next = base + (rand() - 0.5) * 14
    ctx.quadraticCurveTo(x + 35, base - amp * (0.4 + rand() * 0.6), x + 70, next)
    y = next
  }
  ctx.lineTo(w, y)
  ctx.lineTo(w, ground + 10)
  ctx.closePath()
  ctx.fill()
}

function kelp(ctx: Ctx, x: number, bottom: number, height: number, rand: () => number) {
  ctx.strokeStyle = 'rgba(28,120,112,0.5)'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, bottom)
  const sway = 14 + rand() * 10
  ctx.bezierCurveTo(
    x - sway,
    bottom - height / 3,
    x + sway,
    bottom - (height * 2) / 3,
    x - sway / 2,
    bottom - height,
  )
  ctx.stroke()
}

function fan(ctx: Ctx, x: number, bottom: number, size: number, rand: () => number) {
  ctx.strokeStyle = 'rgba(255,132,142,0.55)'
  ctx.lineCap = 'round'
  const branch = (fx: number, fy: number, angle: number, len: number, depth: number) => {
    const tx = fx + Math.cos(angle) * len
    const ty = fy + Math.sin(angle) * len
    ctx.lineWidth = 1 + depth * 1.2
    ctx.beginPath()
    ctx.moveTo(fx, fy)
    ctx.lineTo(tx, ty)
    ctx.stroke()
    if (depth > 0) {
      branch(tx, ty, angle - 0.35 - rand() * 0.2, len * 0.72, depth - 1)
      branch(tx, ty, angle + 0.35 + rand() * 0.2, len * 0.72, depth - 1)
    }
  }
  branch(x, bottom, -Math.PI / 2, size * 0.45, 3)
}

function grain(
  ctx: Ctx,
  rand: () => number,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rand() < 0.6 ? 'rgba(150,100,40,0.32)' : 'rgba(255,255,255,0.55)'
    ctx.fillRect(x + rand() * w, y + rand() * h, 1.4, 1.4)
  }
}

function starfish(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const d = i % 2 ? r * 0.45 : r
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8)
  }
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.fillStyle = '#ff8f5e'
  ctx.fill()
  ctx.strokeStyle = '#c95a2e'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,230,200,0.9)'
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 5
    ctx.beginPath()
    ctx.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.4, 1.4, 0, TAU)
    ctx.fill()
  }
}

function shell(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.beginPath()
  ctx.moveTo(x, y + r * 0.5)
  ctx.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.95)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = 'rgba(170,90,90,0.7)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  for (let i = 1; i < 5; i++) {
    const a = Math.PI * (1.05 + (0.9 * i) / 5)
    ctx.beginPath()
    ctx.moveTo(x, y + r * 0.5)
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    ctx.stroke()
  }
}

function pebble(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = '#a9b8bd'
  ctx.beginPath()
  ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.beginPath()
  ctx.ellipse(x - r * 0.3, y - r * 0.2, r * 0.35, r * 0.18, 0, 0, TAU)
  ctx.fill()
}

/** A soft ray of sunlight, brightest at the top. */
function beam(ctx: Ctx) {
  const light = ctx.createLinearGradient(0, 0, 0, 560)
  light.addColorStop(0, 'rgba(255,255,240,0.55)')
  light.addColorStop(1, 'rgba(255,255,240,0)')
  ctx.fillStyle = light
  ctx.beginPath()
  ctx.moveTo(50, 0)
  ctx.lineTo(100, 0)
  ctx.lineTo(150, 560)
  ctx.lineTo(0, 560)
  ctx.closePath()
  ctx.fill()
}

/** A round, spiky, shaded puffer fish facing right. */
function puffer(ctx: Ctx) {
  const c = 36
  const ink = '#9a5a14'
  ctx.lineJoin = 'round'
  // Tail.
  ctx.fillStyle = '#f2a93a'
  ctx.strokeStyle = ink
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(15, 36)
  ctx.lineTo(3, 24)
  ctx.quadraticCurveTo(9, 36, 3, 48)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Spikes (none where the tail is).
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.11
    if (Math.cos(a) < -0.9) continue
    ctx.beginPath()
    ctx.moveTo(c + Math.cos(a - 0.17) * 21, c + Math.sin(a - 0.17) * 21)
    ctx.lineTo(c + Math.cos(a) * 33, c + Math.sin(a) * 33)
    ctx.lineTo(c + Math.cos(a + 0.17) * 21, c + Math.sin(a + 0.17) * 21)
    ctx.closePath()
    ctx.fillStyle = '#e39a26'
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  // Body, lit from the top left.
  const body = ctx.createRadialGradient(c - 8, c - 10, 3, c, c, 25)
  body.addColorStop(0, '#fff4b8')
  body.addColorStop(0.5, '#ffcc48')
  body.addColorStop(1, '#ec9b22')
  ctx.beginPath()
  ctx.arc(c, c, 24, 0, TAU)
  ctx.fillStyle = body
  ctx.fill()
  // Pale belly and a few spots.
  ctx.save()
  ctx.beginPath()
  ctx.arc(c, c, 23, 0, TAU)
  ctx.clip()
  ctx.fillStyle = 'rgba(255,248,226,0.95)'
  ctx.beginPath()
  ctx.ellipse(c - 1, c + 16, 19, 10, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(214,128,26,0.5)'
  for (const [x, y, r] of [
    [c - 10, c - 12, 3],
    [c - 16, c - 2, 2.4],
    [c - 3, c - 17, 2],
  ]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
  ctx.beginPath()
  ctx.arc(c, c, 24, 0, TAU)
  ctx.lineWidth = 2.5
  ctx.strokeStyle = ink
  ctx.stroke()
  // Side fin.
  ctx.fillStyle = 'rgba(255,214,120,0.95)'
  ctx.beginPath()
  ctx.ellipse(c - 5, c + 5, 8, 4.5, -0.5, 0, TAU)
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#b8741c'
  ctx.stroke()
  // Big eye, rosy cheek, little "o" mouth.
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(c + 10, c - 6, 8.5, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = ink
  ctx.stroke()
  ctx.fillStyle = '#062c55'
  ctx.beginPath()
  ctx.arc(c + 12.5, c - 5.5, 4.5, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(c + 14, c - 7.5, 1.7, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,120,110,0.6)'
  ctx.beginPath()
  ctx.arc(c + 14, c + 7, 4, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#c2502a'
  ctx.beginPath()
  ctx.ellipse(c + 22, c + 3, 2.6, 3.2, 0, 0, TAU)
  ctx.fill()
}

/** A forked pink coral on a rock: the sling. */
function sling(ctx: Ctx) {
  const rock = ctx.createLinearGradient(0, 92, 0, 112)
  rock.addColorStop(0, '#9dbcc6')
  rock.addColorStop(1, '#5d7f8c')
  ctx.fillStyle = rock
  ctx.beginPath()
  ctx.ellipse(48, 101, 36, 10, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.beginPath()
  ctx.ellipse(40, 96, 16, 3, 0, 0, TAU)
  ctx.fill()

  const [a, b] = SLING.tips
  const branches = () => {
    ctx.beginPath()
    ctx.moveTo(48, 98)
    ctx.lineTo(48, 62)
    ctx.moveTo(48, 64)
    ctx.quadraticCurveTo(30, 54, a.x, a.y)
    ctx.moveTo(48, 64)
    ctx.quadraticCurveTo(66, 54, b.x, b.y)
    ctx.moveTo(37, 50)
    ctx.lineTo(28, 47)
    ctx.moveTo(59, 46)
    ctx.lineTo(69, 41)
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  branches()
  ctx.strokeStyle = '#c4503f'
  ctx.lineWidth = 15
  ctx.stroke()
  branches()
  ctx.strokeStyle = '#ff7a66'
  ctx.lineWidth = 10
  ctx.stroke()
  ctx.save()
  ctx.translate(-2.5, -1)
  branches()
  ctx.strokeStyle = 'rgba(255,205,190,0.8)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.restore()
  const rand = seeded(3)
  ctx.fillStyle = 'rgba(255,226,214,0.9)'
  for (let i = 0; i < 18; i++) {
    const t = rand()
    const side = rand() < 0.5 ? a : b
    const x = 48 + (side.x - 48) * t + (rand() - 0.5) * 6
    const y = 64 + (side.y - 64) * t + (rand() - 0.5) * 6
    ctx.beginPath()
    ctx.arc(x, y, 1.5, 0, TAU)
    ctx.fill()
  }
}

/** A bucket-shaped lump of sand: the castle's keep, tower and battlement cubes. */
function bucket(
  ctx: Ctx,
  piece: { w: number; top: number; h: number },
  seed: number,
  kind: 'keep' | 'tower' | 'cube' | 'slab',
) {
  const { w, h, top } = piece
  const cx = PAD + w / 2
  const y0 = PAD
  const y1 = PAD + h
  const shape = () => {
    ctx.beginPath()
    ctx.moveTo(cx - top / 2, y0)
    ctx.lineTo(cx + top / 2, y0)
    ctx.lineTo(cx + w / 2, y1)
    ctx.lineTo(cx - w / 2, y1)
    ctx.closePath()
  }
  const lit = ctx.createLinearGradient(PAD, 0, PAD + w, 0)
  lit.addColorStop(0, '#fdebb6')
  lit.addColorStop(0.5, '#f1cf86')
  lit.addColorStop(1, '#d2a458')
  shape()
  ctx.fillStyle = lit
  ctx.fill()

  ctx.save()
  shape()
  ctx.clip()
  // The bucket's lip and ridges.
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  ctx.fillRect(PAD, y0, w, Math.max(3, h * 0.14))
  if (kind !== 'cube') {
    ctx.strokeStyle = 'rgba(160,110,45,0.4)'
    ctx.lineWidth = 2
    for (const f of [0.16, 0.58, 0.82]) {
      ctx.beginPath()
      ctx.moveTo(PAD, y0 + h * f)
      ctx.lineTo(PAD + w, y0 + h * f)
      ctx.stroke()
    }
  }
  grain(ctx, seeded(seed), PAD, y0, w, h, Math.round((w * h) / 8))
  if (kind === 'keep') {
    // An arched door and two shells pressed into the sand.
    ctx.fillStyle = '#7a5730'
    ctx.beginPath()
    ctx.moveTo(cx - 10, y1)
    ctx.lineTo(cx - 10, y1 - 16)
    ctx.arc(cx, y1 - 16, 10, Math.PI, 0)
    ctx.lineTo(cx + 10, y1)
    ctx.closePath()
    ctx.fill()
    shell(ctx, cx - 28, y0 + h * 0.42, 7, '#ffc4c9')
    shell(ctx, cx + 27, y0 + h * 0.4, 6, '#ffe0b8')
  } else if (kind === 'tower') {
    ctx.fillStyle = '#7a5730'
    ctx.beginPath()
    ctx.moveTo(cx - 6, y0 + h * 0.8)
    ctx.lineTo(cx - 6, y0 + h * 0.45)
    ctx.arc(cx, y0 + h * 0.45, 6, Math.PI, 0)
    ctx.lineTo(cx + 6, y0 + h * 0.8)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  shape()
  ctx.strokeStyle = '#b4843a'
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.stroke()
}

/** A pennant on a stick, in the castle's colour. */
function flag(ctx: Ctx, rim: number) {
  const x = FLAG.poleX
  ctx.strokeStyle = '#7a5230'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, FLAG.h - 2)
  ctx.lineTo(x, 3)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x + 1, 4)
  ctx.quadraticCurveTo(x + 16, 2, FLAG.w - 3, 12)
  ctx.quadraticCurveTo(x + 16, 16, x + 1, 22)
  ctx.closePath()
  ctx.fillStyle = hex(rim)
  ctx.fill()
  ctx.strokeStyle = 'rgba(6,44,85,0.45)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x + 4, 8)
  ctx.quadraticCurveTo(x + 14, 6, x + 22, 10)
  ctx.stroke()
}

function bubble(ctx: Ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.2)'
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(10, 10, 7, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.beginPath()
  ctx.arc(7.5, 7.5, 1.8, 0, TAU)
  ctx.fill()
}

/** A pointing hand for the tutorial (fingertip at HAND_TIP). */
function hand(ctx: Ctx) {
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#062c55'
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  // Thumb, palm with folded fingers, then the pointing finger on top.
  ctx.beginPath()
  ctx.ellipse(15, 40, 6, 10, -0.5, 0, TAU)
  ctx.fill()
  ctx.stroke()
  roundRect(ctx, 16, 27, 34, 30, 11)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  for (const x of [34, 42]) {
    ctx.moveTo(x, 30)
    ctx.lineTo(x, 38)
  }
  ctx.stroke()
  roundRect(ctx, 18, 3, 12, 34, 6)
  ctx.fill()
  ctx.stroke()
}
