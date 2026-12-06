import type { GameObjects, Scene } from 'phaser'
import { seeded } from '@/games/reef-world/textures'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'

// The games' shared look: pictures drawn in code (no image files) onto canvases with gradients and
// soft shadows, and the pieces every scene uses (prompt panel, HUD bar, ambient bubbles).
//
// Kept cheap for Chromebooks' software renderer, where fill rate and texture switches are what cost:
// - A scene's still background is painted once into one full-screen texture (`paintSea`), with the
//   prompt panel's shadow and the HUD bar painted in (`paintChrome`): neither moves, so neither should
//   cost anything per frame.
// - Everything else is packed into one atlas per scene (`buildAtlas`): every extra texture stalls
//   the first time it is drawn and splits the batch every frame after that.
// - No extra full-screen layers; anything that tiles (scrolling water) is its own small texture.

export type Ctx = CanvasRenderingContext2D
export type Draw = (ctx: Ctx) => void
/** Adds a frame to an atlas: `draw` paints it at (0, 0) in a w x h box. */
export type AddFrame = (name: string, w: number, h: number, draw: Draw) => void
type Frame = { name: string; w: number; h: number; draw: Draw }

/** Frames every atlas made with `buildAtlas` has. */
export const KIT = {
  /** A blurred rounded square; nine-slice it into a shadow of any card size. */
  cardShadow: 'kit-card-shadow',
  /** A see-through bubble with a bright rim (32 px). */
  bubble: 'kit-bubble',
  /** A round soft shadow; stretch it under things. */
  shadow: 'kit-shadow',
  /** Shine and rim shading for anything round (targets, pearls); lay it over the shape. */
  gloss: 'kit-gloss',
  /** A rainbow rim and shine for soap-film bubbles. */
  iris: 'kit-iris',
  /** Light from above, scales and a gill for a fish body facing right; lay it over the body. */
  fishShade: 'kit-fish-shade',
  /** A soft warm light, brightest in the middle. */
  glow: 'kit-glow',
} as const

/** Card shadows are nine-sliced; this is each corner's size in the texture. */
export const CARD_SHADOW_SLICE = 36
/** How far a card shadow spreads past the card on each side. */
export const CARD_SHADOW_SPREAD = 14
/** The HUD bar along the bottom of the screen. */
export const HUD_HEIGHT = 48

export const rgba = (c: number, a = 1) =>
  `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`

/** Blends colour `a` toward `b` by `t` (0 = a, 1 = b). */
export function mix(a: number, b: number, t: number): number {
  const ch = (shift: number) => {
    const x = (a >> shift) & 255
    return Math.round(x + (((b >> shift) & 255) - x) * t) << shift
  }
  return ch(16) | ch(8) | ch(0)
}

/** Draws one texture on a canvas, unless it already exists. */
export function paint(scene: Scene, key: string, w: number, h: number, draw: Draw) {
  if (scene.textures.exists(key)) return
  const canvas = scene.textures.createCanvas(key, w, h)
  const ctx = canvas?.getContext()
  if (!canvas || !ctx) return
  draw(ctx)
  canvas.refresh()
}

/** Space around each atlas frame, so a stretched frame never picks up a neighbour's edge. */
const PAD = 4
const ATLAS_WIDTH = 512

/** Packs frames into one canvas texture, in rows, tallest first. */
function paintAtlas(scene: Scene, key: string, frames: Frame[]) {
  let x = 0
  let y = 0
  let rowHeight = 0
  const placed = [...frames]
    .sort((a, b) => b.h - a.h)
    .map((frame) => {
      if (x + frame.w + PAD * 2 > ATLAS_WIDTH) {
        x = 0
        y += rowHeight
        rowHeight = 0
      }
      const at = { ...frame, x: x + PAD, y: y + PAD }
      x += frame.w + PAD * 2
      rowHeight = Math.max(rowHeight, frame.h + PAD * 2)
      return at
    })
  const canvas = scene.textures.createCanvas(key, ATLAS_WIDTH, y + rowHeight)
  const ctx = canvas?.getContext()
  if (!canvas || !ctx) return
  for (const frame of placed) {
    ctx.save()
    ctx.translate(frame.x, frame.y)
    ctx.beginPath()
    ctx.rect(0, 0, frame.w, frame.h)
    ctx.clip()
    frame.draw(ctx)
    ctx.restore()
    canvas.add(frame.name, 0, frame.x, frame.y, frame.w, frame.h)
  }
  canvas.refresh()
}

/**
 * Makes a scene's atlas: the KIT frames plus the scene's own (`addFrames`), unless `key` already
 * exists. Put anything that changes the pictures (a cosmetic's colours) in the key. Returns `key`.
 */
export function buildAtlas(scene: Scene, key: string, addFrames: (add: AddFrame) => void): string {
  if (scene.textures.exists(key)) return key
  const frames: Frame[] = []
  const add: AddFrame = (name, w, h, draw) => frames.push({ name, w, h, draw })
  addKitFrames(add)
  addFrames(add)
  paintAtlas(scene, key, frames)
  return key
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** A soft drop shadow for whatever is drawn next. */
export function softShadow(ctx: Ctx, blur = 6, dx = 3, dy = 5) {
  ctx.shadowColor = 'rgba(2,24,48,0.4)'
  ctx.shadowBlur = blur
  ctx.shadowOffsetX = dx
  ctx.shadowOffsetY = dy
}

export function noShadow(ctx: Ctx) {
  ctx.shadowColor = 'rgba(0,0,0,0)'
  ctx.shadowBlur = 0
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 0
}

let caustics: HTMLCanvasElement | null = null

/**
 * Caustics: the bright net of sunlight on the sea floor, made from the edges of a wrapped Voronoi
 * pattern (where the nearest two points are about the same distance away). Each pixel is looked up
 * a little off its place, by waves that repeat once across the tile, so the lines curve the way
 * real caustics do and the 128 px tile still wraps. Draw it into another texture; it is not one.
 */
export function causticsCanvas(): HTMLCanvasElement {
  if (caustics) return caustics
  const size = 128
  const canvas = (caustics = document.createElement('canvas'))
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const rand = seeded(9)
    const points: { x: number; y: number }[] = []
    for (let i = 0; i < 12; i++) {
      const x = rand() * size
      const y = rand() * size
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) points.push({ x: x + dx, y: y + dy })
      }
    }
    const image = ctx.createImageData(size, size)
    const wave = (v: number, k: number) => Math.sin((v / size) * Math.PI * 2 * k)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const wx = x + wave(y, 2) * 5 + wave(y, 3) * 2
        const wy = y + wave(x, 2) * 5 + wave(x, 3) * 2
        let f1 = Infinity
        let f2 = Infinity
        for (const p of points) {
          const d = (p.x - wx) ** 2 + (p.y - wy) ** 2
          if (d < f1) {
            f2 = f1
            f1 = d
          } else if (d < f2) f2 = d
        }
        const edge = Math.sqrt(f2) - Math.sqrt(f1)
        const light = Math.max(0, 1 - edge / 3.5) ** 1.5
        const i = (y * size + x) * 4
        image.data[i] = 220
        image.data[i + 1] = 250
        image.data[i + 2] = 255
        image.data[i + 3] = Math.round(light * light * 255)
      }
    }
    ctx.putImageData(image, 0, 0)
  }
  return canvas
}

// Kit frames ---------------------------------------------------------------------

function addKitFrames(add: AddFrame) {
  add(KIT.cardShadow, 96, 96, (ctx) => {
    ctx.shadowColor = 'rgba(2,24,48,0.6)'
    ctx.shadowBlur = 12
    ctx.fillStyle = 'rgba(2,24,48,0.35)'
    roundRect(ctx, 14, 14, 68, 68, 20)
    ctx.fill()
  })

  add(KIT.bubble, 32, 32, (ctx) => {
    const body = ctx.createRadialGradient(16, 16, 4, 16, 16, 15)
    body.addColorStop(0, 'rgba(255,255,255,0.06)')
    body.addColorStop(0.75, 'rgba(255,255,255,0.16)')
    body.addColorStop(1, 'rgba(255,255,255,0.75)')
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.arc(16, 16, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.beginPath()
    ctx.ellipse(11, 10, 4, 2.6, -0.6, 0, Math.PI * 2)
    ctx.fill()
  })

  add(KIT.shadow, 128, 128, (ctx) => {
    const blob = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    blob.addColorStop(0, 'rgba(2,24,48,0.55)')
    blob.addColorStop(0.6, 'rgba(2,24,48,0.25)')
    blob.addColorStop(1, 'rgba(2,24,48,0)')
    ctx.fillStyle = blob
    ctx.fillRect(0, 0, 128, 128)
  })

  // Lit from the top left: a darker rim toward the bottom right and a soft highlight.
  add(KIT.gloss, 128, 128, (ctx) => {
    ctx.beginPath()
    ctx.arc(64, 64, 63, 0, Math.PI * 2)
    ctx.clip()
    const rim = ctx.createRadialGradient(52, 48, 30, 64, 64, 66)
    rim.addColorStop(0, 'rgba(2,24,48,0)')
    rim.addColorStop(0.75, 'rgba(2,24,48,0.06)')
    rim.addColorStop(1, 'rgba(2,24,48,0.3)')
    ctx.fillStyle = rim
    ctx.fillRect(0, 0, 128, 128)
    const shine = ctx.createRadialGradient(42, 34, 2, 42, 34, 26)
    shine.addColorStop(0, 'rgba(255,255,255,0.85)')
    shine.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = shine
    ctx.beginPath()
    ctx.ellipse(42, 34, 26, 15, -0.6, 0, Math.PI * 2)
    ctx.fill()
  })

  // Soap film: a thin rainbow just inside the rim, and two highlights.
  add(KIT.iris, 128, 128, (ctx) => {
    const film = ctx.createLinearGradient(0, 0, 128, 128)
    film.addColorStop(0, 'rgba(255,140,200,0.55)')
    film.addColorStop(0.35, 'rgba(120,230,255,0.55)')
    film.addColorStop(0.65, 'rgba(255,240,140,0.5)')
    film.addColorStop(1, 'rgba(170,140,255,0.55)')
    ctx.strokeStyle = film
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.arc(64, 64, 56, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.beginPath()
    ctx.ellipse(40, 34, 16, 8, -0.7, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(92, 96, 4, 0, Math.PI * 2)
    ctx.fill()
  })

  add(KIT.fishShade, 192, 96, (ctx) => {
    ctx.beginPath()
    ctx.ellipse(96, 48, 95, 47, 0, 0, Math.PI * 2)
    ctx.clip()
    const light = ctx.createLinearGradient(0, 0, 0, 96)
    light.addColorStop(0, 'rgba(255,255,255,0.45)')
    light.addColorStop(0.45, 'rgba(255,255,255,0)')
    light.addColorStop(1, 'rgba(2,24,48,0.32)')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 192, 96)
    // Scales: rows of small arcs across the back half.
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'
    ctx.lineWidth = 2
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        const x = 30 + col * 18 + (row % 2) * 9
        const y = 30 + row * 16
        ctx.beginPath()
        ctx.arc(x, y, 8, -Math.PI / 2, Math.PI / 2)
        ctx.stroke()
      }
    }
    // Gill.
    ctx.strokeStyle = 'rgba(2,24,48,0.28)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(118, 48, 26, -1.1, 1.1)
    ctx.stroke()
  })

  add(KIT.glow, 128, 128, (ctx) => {
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    glow.addColorStop(0, 'rgba(255,244,190,0.9)')
    glow.addColorStop(0.35, 'rgba(255,236,160,0.35)')
    glow.addColorStop(1, 'rgba(255,236,160,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 128, 128)
  })
}

// Still backgrounds -------------------------------------------------------------------

export type SeaOptions = {
  /** Water colour at the top and the bottom. */
  top: number
  bottom: number
  /** How bright the light shafts from the surface are (0 for none). */
  rays: number
  /** Sand: the top of the dune in the middle, and its colour; null for no floor. */
  floor: { y: number; color: number } | null
  /** Kelp at the sides, and rocks and coral on the sand. */
  scenery: boolean
  /** The prompt panel's shadow and the HUD bar, painted in. */
  chrome: Chrome
  /** Specks of marine snow (the deep sea). */
  snow?: boolean
  seed?: number
}

/**
 * Paints a still underwater background into one full-screen texture: light from the surface, a
 * far reef, kelp, a sand floor with caustics and ripples, rocks and coral, and darker edges.
 */
export function paintSea(scene: Scene, key: string, o: SeaOptions) {
  paint(scene, key, WIDTH, HEIGHT, (ctx) => {
    const rand = seeded(o.seed ?? 1)
    const water = ctx.createLinearGradient(0, 0, 0, HEIGHT)
    water.addColorStop(0, rgba(o.top))
    water.addColorStop(1, rgba(o.bottom))
    ctx.fillStyle = water
    ctx.fillRect(0, 0, WIDTH, HEIGHT)

    // Light shafts: slanted beams fading with depth.
    if (o.rays > 0) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const fade = ctx.createLinearGradient(0, 0, 0, HEIGHT * 0.8)
      fade.addColorStop(0, `rgba(255,255,255,${0.12 * o.rays})`)
      fade.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = fade
      for (let i = 0; i < 6; i++) {
        const x = 40 + i * 140 + rand() * 60
        const w = 30 + rand() * 60
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x + w, 0)
        ctx.lineTo(x + w + 180, HEIGHT * 0.8)
        ctx.lineTo(x + 120, HEIGHT * 0.8)
        ctx.closePath()
        ctx.fill()
      }
      ctx.restore()
    }

    if (o.snow) {
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = `rgba(220,240,255,${0.08 + rand() * 0.22})`
        ctx.beginPath()
        ctx.arc(rand() * WIDTH, rand() * HEIGHT, 0.8 + rand() * 2, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const floorY = o.floor?.y ?? HEIGHT
    // A far reef: a soft silhouette just above the floor, in the water's colour.
    if (o.scenery) {
      ctx.fillStyle = rgba(mix(o.bottom, o.top, 0.35), 0.55)
      ctx.beginPath()
      ctx.moveTo(0, floorY + 10)
      for (let x = 0; x <= WIDTH; x += 40) ctx.lineTo(x, floorY - 18 - rand() * 34)
      ctx.lineTo(WIDTH, floorY + 10)
      ctx.closePath()
      ctx.fill()
      for (const [x, h] of [
        [26, 220],
        [64, 160],
        [WIDTH - 30, 240],
        [WIDTH - 70, 150],
      ]) {
        drawKelp(ctx, x, floorY + 20, h)
      }
    }

    if (o.floor) {
      const { color } = o.floor
      const dune = new Path2D()
      dune.moveTo(0, floorY + 24)
      dune.quadraticCurveTo(WIDTH / 2, floorY - 24, WIDTH, floorY + 24)
      dune.lineTo(WIDTH, HEIGHT)
      dune.lineTo(0, HEIGHT)
      dune.closePath()
      const sand = ctx.createLinearGradient(0, floorY, 0, HEIGHT)
      sand.addColorStop(0, rgba(mix(color, 0xffffff, 0.2)))
      sand.addColorStop(1, rgba(mix(color, 0x5a3a10, 0.25)))
      ctx.fillStyle = sand
      ctx.fill(dune)
      ctx.save()
      ctx.clip(dune)
      // Sunlight on the sand.
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.25
      const caustics = causticsCanvas()
      for (let x = 0; x < WIDTH; x += 256) {
        for (let y = floorY - 24; y < HEIGHT; y += 256) ctx.drawImage(caustics, x, y, 256, 256)
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      // Ripples.
      ctx.strokeStyle = 'rgba(120,80,30,0.18)'
      ctx.lineWidth = 2
      for (let y = floorY + 16; y < HEIGHT; y += 14) {
        ctx.beginPath()
        for (let x = 0; x <= WIDTH; x += 10) {
          const yy = y + Math.sin(x / 40 + y) * 3
          if (x === 0) ctx.moveTo(x, yy)
          else ctx.lineTo(x, yy)
        }
        ctx.stroke()
      }
      ctx.restore()
      if (o.scenery) {
        drawRock(ctx, 110, floorY + 26, 90, 46)
        drawRock(ctx, WIDTH - 130, floorY + 30, 70, 36)
        drawCoral(ctx, 180, floorY + 22, 46, 0xff7f6e)
        drawCoral(ctx, WIDTH - 190, floorY + 26, 40, 0xa77bd6)
        drawCoral(ctx, WIDTH - 60, floorY + 34, 34, 0xf0a93a)
        drawSeaGrass(ctx, 250, floorY + 18)
        drawSeaGrass(ctx, WIDTH - 260, floorY + 20)
      }
    }

    // Darker water toward the edges.
    const vignette = ctx.createRadialGradient(
      WIDTH / 2,
      HEIGHT * 0.45,
      HEIGHT * 0.35,
      WIDTH / 2,
      HEIGHT / 2,
      WIDTH * 0.75,
    )
    vignette.addColorStop(0, 'rgba(2,20,45,0)')
    vignette.addColorStop(1, 'rgba(2,20,45,0.4)')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    paintChrome(ctx, o.chrome)
  })
}

/** Where the prompt panel goes (its centre and size); the HUD bar is always along the bottom. */
export type Chrome = { prompt: { x: number; y: number; width: number; height: number } }

/**
 * Paints the still parts of the interface into a background: the prompt panel's soft shadow (the
 * panel itself stays a live object above the effects, see `addPromptPanel`) and the HUD bar.
 */
export function paintChrome(ctx: Ctx, { prompt }: Chrome) {
  ctx.save()
  ctx.shadowColor = 'rgba(2,24,48,0.5)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 6
  ctx.fillStyle = 'rgba(2,24,48,0.35)'
  roundRect(
    ctx,
    prompt.x - prompt.width / 2,
    prompt.y - prompt.height / 2,
    prompt.width,
    prompt.height,
    28,
  )
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = 'rgba(6,44,85,0.88)'
  ctx.fillRect(0, HEIGHT - HUD_HEIGHT, WIDTH, HUD_HEIGHT)
  ctx.fillStyle = 'rgba(31,181,201,0.8)'
  ctx.fillRect(0, HEIGHT - HUD_HEIGHT, WIDTH, 2)
}

/** A kelp strand rising from (x, baseY), leaves on alternate sides. */
export function drawKelp(ctx: Ctx, x: number, baseY: number, height: number) {
  const stalk = (y: number) => x + Math.sin((baseY - y) / 26) * 8
  ctx.save()
  softShadow(ctx, 6, 3, 4)
  const leaf = ctx.createLinearGradient(x - 20, 0, x + 20, 0)
  leaf.addColorStop(0, rgba(0x1f6b3a))
  leaf.addColorStop(0.5, rgba(0x4fa866))
  leaf.addColorStop(1, rgba(0x1f6b3a))
  ctx.fillStyle = leaf
  for (let y = baseY - 20, side = 1; y > baseY - height; y -= 24, side = -side) {
    const sx = stalk(y)
    ctx.beginPath()
    ctx.moveTo(sx, y)
    ctx.quadraticCurveTo(sx + side * 24, y - 4, sx + side * 18, y - 22)
    ctx.quadraticCurveTo(sx + side * 4, y - 14, sx, y)
    ctx.fill()
  }
  noShadow(ctx)
  ctx.strokeStyle = rgba(0x1b5c33)
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let y = baseY; y >= baseY - height; y -= 6) {
    if (y === baseY) ctx.moveTo(stalk(y), y)
    else ctx.lineTo(stalk(y), y)
  }
  ctx.stroke()
  ctx.restore()
}

/** A smooth rock sitting on the sand at (x, baseY), lit from the top left. */
export function drawRock(ctx: Ctx, x: number, baseY: number, w: number, h: number) {
  ctx.save()
  softShadow(ctx, 10, 4, 6)
  const body = ctx.createRadialGradient(
    x - w * 0.2,
    baseY - h * 0.8,
    4,
    x,
    baseY - h * 0.4,
    w * 0.7,
  )
  body.addColorStop(0, rgba(0xa9c0cb))
  body.addColorStop(0.6, rgba(0x6f8a98))
  body.addColorStop(1, rgba(0x405866))
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.ellipse(x, baseY, w / 2, h, 0, Math.PI, 0)
  ctx.fill()
  noShadow(ctx)
  ctx.fillStyle = 'rgba(110,190,120,0.4)'
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    ctx.arc(x + w * 0.1 + i * 6, baseY - h * 0.25 - (i % 2) * 6, 3 + (i % 3), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** Branching coral seen from the side, growing up from (x, baseY), lighter at the tips. */
export function drawCoral(ctx: Ctx, x: number, baseY: number, size: number, color: number) {
  ctx.save()
  softShadow(ctx, 6, 3, 4)
  ctx.lineCap = 'round'
  const branch = (bx: number, by: number, angle: number, length: number, width: number) => {
    const ex = bx + Math.cos(angle) * length
    const ey = by + Math.sin(angle) * length
    ctx.strokeStyle = rgba(mix(color, 0x000000, width > 6 ? 0.2 : 0))
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(bx, by)
    ctx.lineTo(ex, ey)
    ctx.stroke()
    if (width > 4) {
      branch(ex, ey, angle - 0.45, length * 0.72, width * 0.7)
      branch(ex, ey, angle + 0.4, length * 0.7, width * 0.7)
    } else {
      ctx.fillStyle = rgba(mix(color, 0xffffff, 0.45))
      ctx.beginPath()
      ctx.arc(ex, ey, width * 0.9, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  branch(x, baseY, -Math.PI / 2, size * 0.5, 10)
  ctx.restore()
}

/** A tuft of sea grass at (x, baseY). */
export function drawSeaGrass(ctx: Ctx, x: number, baseY: number) {
  ctx.save()
  ctx.lineCap = 'round'
  for (let i = 0; i < 7; i++) {
    const lean = (i - 3) * 7
    const grass = ctx.createLinearGradient(0, baseY, 0, baseY - 60)
    grass.addColorStop(0, rgba(0x2c7c45))
    grass.addColorStop(1, rgba(0x8fd77a))
    ctx.strokeStyle = grass
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(x + i * 3 - 9, baseY)
    ctx.quadraticCurveTo(x + lean * 0.4, baseY - 30, x + lean, baseY - 44 - (i % 3) * 8)
    ctx.stroke()
  }
  ctx.restore()
}

// Interface ---------------------------------------------------------------------

/**
 * The white prompt panel, centred on (x, y), with a teal edge. Its shadow is painted into the
 * background (`paintChrome` with the same rectangle).
 */
export function addPromptPanel(
  scene: Scene,
  o: { x: number; y: number; width: number; height: number; depth: number },
): GameObjects.Rectangle {
  return scene.add
    .rectangle(o.x, o.y, o.width, o.height, 0xffffff)
    .setRounded(28)
    .setStrokeStyle(3, 0x1fb5c9)
    .setDepth(o.depth)
}

export type Hud = {
  /** Left side, e.g. "Question 3 of 10". */
  setProgress(text: string): void
  /** Right side, in a pill, e.g. "Score: 2". */
  setScore(text: string): void
}

/**
 * The HUD on its bar along the bottom (the bar is painted into the background by `paintChrome`):
 * progress on the left, the score in a pill on the right.
 */
export function addHud(scene: Scene, depth: number): Hud {
  const y = HEIGHT - HUD_HEIGHT / 2
  const style = { fontFamily: gameFont(), fontSize: '26px', fontStyle: 'bold', color: '#ffffff' }
  const progress = scene.add.text(20, y, '', style).setOrigin(0, 0.5).setDepth(depth)
  const pill = scene.add
    .rectangle(WIDTH - 10, y, 100, 36, 0xffffff, 0.12)
    .setOrigin(1, 0.5)
    .setRounded(18)
    .setDepth(depth)
  const score = scene.add
    .text(WIDTH - 24, y, '', style)
    .setOrigin(1, 0.5)
    .setDepth(depth)
  return {
    setProgress: (text) => progress.setText(text),
    setScore: (text) => {
      score.setText(text)
      pill.setSize(score.width + 28, 36).setVisible(text !== '')
    },
  }
}

/** Where the combo badge sits on the HUD bar: in the middle, between progress and score. */
export const HUD_COMBO_AT = { x: WIDTH / 2, y: HEIGHT - HUD_HEIGHT / 2 }

/** A few bubbles drifting up from the floor. Skip it when motion is reduced. */
export function addAmbientBubbles(scene: Scene, atlas: string, count: number, depth = 0) {
  for (let i = 0; i < count; i++) {
    const bubble = scene.add
      .image((i * 137 + 60) % WIDTH, HEIGHT - 60, atlas, KIT.bubble)
      .setScale(0.3 + (i % 3) * 0.12)
      .setAlpha(0.8)
      .setDepth(depth)
    scene.tweens.add({
      targets: bubble,
      y: -20,
      x: bubble.x + (i % 2 ? 20 : -20),
      duration: 7000 + (i % 5) * 1200,
      delay: i * 700,
      repeat: -1,
    })
  }
}
