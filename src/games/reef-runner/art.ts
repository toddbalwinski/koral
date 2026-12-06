import type { Scene } from 'phaser'
import { seeded } from '@/games/reef-world/textures'
import {
  buildAtlas,
  causticsCanvas,
  mix,
  noShadow,
  paint,
  rgba,
  softShadow,
} from '@/games/shared/art'
import type { AddFrame } from '@/games/shared/art'

// Reef Runner's pictures, drawn with the shared art kit (src/games/shared/art.ts): everything but
// the tiled sea floor is in one atlas, with the kit's frames (bubble, shadows) alongside.

/** The sea floor: its own texture, because it tiles. */
export const FLOOR = 'rr-floor'

/** Frame names in the atlas. */
export const ART = {
  shell: 'rr-shell',
  beam: 'rr-beam',
  bubbleFull: 'rr-bubble-full',
  kelp: 'rr-kelp',
  head: 'rr-head',
  frontFlipper: 'rr-flipper-front',
  backFlipper: 'rr-flipper-back',
  fan: 'rr-fan',
  fish: 'rr-fish',
  speck: 'rr-speck',
} as const

/** The reef walls' big pieces, picked at random as they scroll past. */
export const WALL_KEYS = ['rr-brain', 'rr-table', 'rr-staghorn', 'rr-sponge'] as const

/** Sea-floor scenery, picked at random as the reef scrolls. */
export const DECOR_KEYS = [
  'rr-coral-pink',
  'rr-coral-violet',
  'rr-coral-gold',
  'rr-rock',
  'rr-star',
  'rr-grass',
  'rr-anemone',
] as const

/** Where the shell's middle sits in the shell texture, as an origin. */
export const SHELL_ORIGIN = { x: 0.5, y: 48 / 104 }
/** Where a flipper joins the body, as an origin (the right-hand flipper; the left is mirrored). */
export const FLIPPER_ROOT = { x: 0.1, y: 0.5 }

const SKIN = 0x7fd39a
const SKIN_DARK = 0x3f9e5b

/** The turtle's shell colours (a shell cosmetic changes them). */
export type ShellColours = { shell: number; edge: number; inner: number }

/** Makes the floor and the atlas (with the shell in these colours); returns the atlas's key. */
export function buildRunnerTextures(scene: Scene, colours: ShellColours): string {
  buildFloor(scene)
  return buildAtlas(scene, `rr-atlas-${colours.shell}-${colours.edge}-${colours.inner}`, (add) => {
    buildUi(add)
    buildDecor(add)
    buildReefLife(add)
    buildTurtle(add, colours)
  })
}

// Water ------------------------------------------------------------------------

function buildFloor(scene: Scene) {
  // Sand seen through the water. Everything is drawn again one tile over in each direction,
  // so the tile has no seams when it scrolls.
  paint(scene, FLOOR, 256, 256, (ctx) => {
    const size = 256
    const rand = seeded(3)
    const wrapped = (draw: (dx: number, dy: number) => void) => {
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(dx, dy)
    }
    ctx.fillStyle = rgba(0x1b7ea6)
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 12; i++) {
      const x = rand() * size
      const y = rand() * size
      const r = 30 + rand() * 60
      const tone = i % 2 === 0 ? 'rgba(120,225,240,0.16)' : 'rgba(4,40,80,0.2)'
      wrapped((dx, dy) => {
        const glow = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r)
        glow.addColorStop(0, tone)
        glow.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = glow
        ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2)
      })
    }
    // Sand ripples: two waves across the tile, so they line up with the next tile sideways.
    ctx.lineCap = 'round'
    for (let row = 0; row < 8; row++) {
      const y0 = row * 32 + 8 + rand() * 8
      const phase = rand() * Math.PI * 2
      for (const [offset, colour, width] of [
        [3, 'rgba(3,30,60,0.12)', 3],
        [0, 'rgba(255,255,255,0.09)', 2],
      ] as const) {
        ctx.strokeStyle = colour
        ctx.lineWidth = width
        ctx.beginPath()
        for (let x = 0; x <= size; x += 4) {
          const y = y0 + offset + Math.sin((x / size) * Math.PI * 4 + phase) * 5
          if (x === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
    }
    // Pebbles and shell bits.
    for (let i = 0; i < 16; i++) {
      const x = rand() * size
      const y = rand() * size
      const r = 1.5 + rand() * 3
      wrapped((dx, dy) => {
        ctx.fillStyle = 'rgba(3,30,60,0.18)'
        ctx.beginPath()
        ctx.ellipse(x + dx + 1, y + dy + 1.5, r, r * 0.8, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(210,245,250,0.22)'
        ctx.beginPath()
        ctx.ellipse(x + dx, y + dy, r, r * 0.8, 0, 0, Math.PI * 2)
        ctx.fill()
      })
    }
    // Sunlight on top, stretched to the tile (soft light needs no detail).
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.3
    ctx.drawImage(causticsCanvas(), 0, 0, size, size)
  })
}

// Interface -------------------------------------------------------------------

function buildUi(add: AddFrame) {
  // The chosen lane's beam: brightest by the turtle, fading up the lane, soft at the sides.
  add(ART.beam, 64, 128, (ctx) => {
    const up = ctx.createLinearGradient(0, 128, 0, 0)
    up.addColorStop(0, 'rgba(200,250,255,0.5)')
    up.addColorStop(0.6, 'rgba(200,250,255,0.22)')
    up.addColorStop(1, 'rgba(200,250,255,0.12)')
    ctx.fillStyle = up
    ctx.fillRect(0, 0, 64, 128)
    ctx.globalCompositeOperation = 'destination-in'
    const sides = ctx.createLinearGradient(0, 0, 64, 0)
    sides.addColorStop(0, 'rgba(0,0,0,0)')
    sides.addColorStop(0.12, 'rgba(0,0,0,1)')
    sides.addColorStop(0.88, 'rgba(0,0,0,1)')
    sides.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = sides
    ctx.fillRect(0, 0, 64, 128)
  })

  // A filled streak bubble: glossy teal.
  add(ART.bubbleFull, 32, 32, (ctx) => {
    const body = ctx.createRadialGradient(12, 11, 2, 16, 16, 16)
    body.addColorStop(0, rgba(0x9ff3fb))
    body.addColorStop(0.45, rgba(0x2cc6da))
    body.addColorStop(1, rgba(0x0b7f99))
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.arc(16, 16, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.beginPath()
    ctx.ellipse(11, 10, 4.5, 2.8, -0.6, 0, Math.PI * 2)
    ctx.fill()
  })

  // Kelp: a swaying stalk with leaves on alternate sides; stretched to the gate's height.
  add(ART.kelp, 44, 200, (ctx) => {
    const stalkX = (y: number) => 22 + Math.sin(y / 18) * 4
    softShadow(ctx, 4, 2, 3)
    const leaf = ctx.createLinearGradient(0, 0, 44, 0)
    leaf.addColorStop(0, rgba(0x2a7a43))
    leaf.addColorStop(0.5, rgba(0x58b36e))
    leaf.addColorStop(1, rgba(0x2a7a43))
    ctx.fillStyle = leaf
    for (let y = 14, side = 1; y < 190; y += 22, side = -side) {
      const x = stalkX(y)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + side * 20, y - 4, x + side * 16, y - 18)
      ctx.quadraticCurveTo(x + side * 4, y - 12, x, y)
      ctx.fill()
    }
    noShadow(ctx)
    ctx.strokeStyle = rgba(0x23683a)
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let y = 2; y <= 198; y += 4) {
      if (y === 2) ctx.moveTo(stalkX(y), y)
      else ctx.lineTo(stalkX(y), y)
    }
    ctx.stroke()
    ctx.strokeStyle = 'rgba(200,255,210,0.35)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  })
}

// Scenery ----------------------------------------------------------------------

function buildDecor(add: AddFrame) {
  const corals: [string, number, number][] = [
    ['rr-coral-pink', 0xff7f6e, 0xffc2b5],
    ['rr-coral-violet', 0xa77bd6, 0xe0c8ff],
    ['rr-coral-gold', 0xf0a93a, 0xffe08a],
  ]
  for (const [key, base, tip] of corals) {
    // Branching coral seen from above: fingers out from the middle, lighter at the tips.
    add(key, 96, 96, (ctx) => {
      const rand = seeded(key.length * 13 + base)
      softShadow(ctx)
      ctx.lineCap = 'round'
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2 + rand() * 0.5
        const reach = 22 + rand() * 14
        const x = 48 + Math.cos(angle) * reach
        const y = 48 + Math.sin(angle) * reach
        const branch = ctx.createLinearGradient(48, 48, x, y)
        branch.addColorStop(0, rgba(mix(base, 0x000000, 0.25)))
        branch.addColorStop(1, rgba(base))
        ctx.strokeStyle = branch
        ctx.lineWidth = 9
        ctx.beginPath()
        ctx.moveTo(48, 48)
        ctx.quadraticCurveTo(
          48 + Math.cos(angle + 0.5) * reach * 0.5,
          48 + Math.sin(angle + 0.5) * reach * 0.5,
          x,
          y,
        )
        ctx.stroke()
        ctx.fillStyle = rgba(tip)
        ctx.beginPath()
        ctx.arc(x, y, 5.5, 0, Math.PI * 2)
        ctx.fill()
      }
      noShadow(ctx)
      ctx.fillStyle = rgba(mix(base, 0x000000, 0.3))
      ctx.beginPath()
      ctx.arc(48, 48, 7, 0, Math.PI * 2)
      ctx.fill()
    })
  }

  // A smooth rock, lit from the top left, with a little moss.
  add('rr-rock', 96, 96, (ctx) => {
    const rand = seeded(21)
    softShadow(ctx, 8, 4, 6)
    const body = ctx.createRadialGradient(38, 36, 4, 48, 48, 38)
    body.addColorStop(0, rgba(0xa9c0cb))
    body.addColorStop(0.6, rgba(0x6f8a98))
    body.addColorStop(1, rgba(0x48606d))
    ctx.fillStyle = body
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2
      const r = 26 + rand() * 9
      const x = 48 + Math.cos(angle) * r
      const y = 48 + Math.sin(angle) * r * 0.8
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()
    noShadow(ctx)
    ctx.fillStyle = 'rgba(110,190,120,0.45)'
    for (let i = 0; i < 6; i++) {
      ctx.beginPath()
      ctx.arc(56 + rand() * 12, 50 + rand() * 12, 2 + rand() * 3, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  // A starfish with rounded arms and a dotted back.
  add('rr-star', 96, 96, (ctx) => {
    softShadow(ctx)
    const body = ctx.createRadialGradient(44, 44, 2, 48, 48, 34)
    body.addColorStop(0, rgba(0xffd08a))
    body.addColorStop(0.5, rgba(0xffa04d))
    body.addColorStop(1, rgba(0xe0662f))
    ctx.fillStyle = body
    ctx.beginPath()
    for (let i = 0; i < 5; i++) {
      const tip = -Math.PI / 2 + (i / 5) * Math.PI * 2
      const between = tip + Math.PI / 5
      const tx = 48 + Math.cos(tip) * 34
      const ty = 48 + Math.sin(tip) * 34
      const bx = 48 + Math.cos(between) * 12
      const by = 48 + Math.sin(between) * 12
      if (i === 0)
        ctx.moveTo(48 + Math.cos(tip - Math.PI / 5) * 12, 48 + Math.sin(tip - Math.PI / 5) * 12)
      ctx.quadraticCurveTo(tx + Math.cos(tip - 0.6) * 4, ty + Math.sin(tip - 0.6) * 4, tx, ty)
      ctx.quadraticCurveTo(tx + Math.cos(tip + 0.6) * 4, ty + Math.sin(tip + 0.6) * 4, bx, by)
    }
    ctx.closePath()
    ctx.fill()
    noShadow(ctx)
    ctx.fillStyle = 'rgba(255,240,210,0.7)'
    for (let i = 0; i < 5; i++) {
      const tip = -Math.PI / 2 + (i / 5) * Math.PI * 2
      for (const r of [12, 19, 26]) {
        ctx.beginPath()
        ctx.arc(48 + Math.cos(tip) * r, 48 + Math.sin(tip) * r, 1.8, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  })

  // A tuft of sea grass seen from above: blades fanning out.
  add('rr-grass', 96, 96, (ctx) => {
    const rand = seeded(33)
    softShadow(ctx, 5, 2, 4)
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + rand() * 0.4
      const reach = 28 + rand() * 12
      const bend = (rand() - 0.5) * 0.9
      const tx = 48 + Math.cos(angle) * reach
      const ty = 48 + Math.sin(angle) * reach
      const blade = ctx.createLinearGradient(48, 48, tx, ty)
      blade.addColorStop(0, rgba(0x2c7c45))
      blade.addColorStop(1, rgba(0x8fd77a))
      ctx.fillStyle = blade
      const nx = -Math.sin(angle) * 4
      const ny = Math.cos(angle) * 4
      ctx.beginPath()
      ctx.moveTo(48 + nx, 48 + ny)
      ctx.quadraticCurveTo(
        48 + Math.cos(angle + bend) * reach * 0.6,
        48 + Math.sin(angle + bend) * reach * 0.6,
        tx,
        ty,
      )
      ctx.quadraticCurveTo(
        48 + Math.cos(angle + bend) * reach * 0.5,
        48 + Math.sin(angle + bend) * reach * 0.5,
        48 - nx,
        48 - ny,
      )
      ctx.fill()
    }
  })

  // An anemone: a ring of soft tentacles round a mouth.
  add('rr-anemone', 96, 96, (ctx) => {
    softShadow(ctx)
    for (const [r, count, size, colour] of [
      [26, 14, 7, 0xff8fc0],
      [17, 11, 6, 0xffb3d6],
    ] as const) {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2
        const x = 48 + Math.cos(angle) * r
        const y = 48 + Math.sin(angle) * r
        const blob = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, size)
        blob.addColorStop(0, rgba(0xfff0f7))
        blob.addColorStop(1, rgba(colour))
        ctx.fillStyle = blob
        ctx.beginPath()
        ctx.arc(x, y, size, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    noShadow(ctx)
    ctx.fillStyle = rgba(0xc2407a)
    ctx.beginPath()
    ctx.arc(48, 48, 8, 0, Math.PI * 2)
    ctx.fill()
  })
}

// Reef walls and life --------------------------------------------------------------

/**
 * The reef walls' big pieces, seen from above, lit from the top left like everything else:
 * brain coral, table coral, a staghorn thicket and tube sponges.
 */
function buildReefLife(add: AddFrame) {
  add(WALL_KEYS[0], 128, 128, (ctx) => {
    // Brain coral: a dome with winding grooves.
    softShadow(ctx, 10, 5, 7)
    const dome = ctx.createRadialGradient(52, 50, 6, 64, 64, 54)
    dome.addColorStop(0, rgba(0xf6dd9a))
    dome.addColorStop(0.7, rgba(0xd9a95a))
    dome.addColorStop(1, rgba(0x9c6f33))
    ctx.fillStyle = dome
    ctx.beginPath()
    ctx.arc(64, 64, 52, 0, Math.PI * 2)
    ctx.fill()
    noShadow(ctx)
    ctx.save()
    ctx.beginPath()
    ctx.arc(64, 64, 48, 0, Math.PI * 2)
    ctx.clip()
    ctx.strokeStyle = 'rgba(110,70,25,0.45)'
    ctx.lineWidth = 3
    for (let row = -4; row <= 4; row++) {
      ctx.beginPath()
      for (let x = 10; x <= 118; x += 4) {
        const y = 64 + row * 11 + Math.sin(x / 7 + row * 1.7) * 4
        if (x === 10) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    ctx.restore()
  })

  add(WALL_KEYS[1], 128, 128, (ctx) => {
    // Table coral: a wide flat plate, ridged from the middle out.
    softShadow(ctx, 12, 6, 9)
    const plate = ctx.createRadialGradient(56, 54, 4, 64, 64, 58)
    plate.addColorStop(0, rgba(0xbfe6c8))
    plate.addColorStop(0.75, rgba(0x6fb489))
    plate.addColorStop(1, rgba(0x3f7d59))
    ctx.fillStyle = plate
    ctx.beginPath()
    for (let i = 0; i <= 24; i++) {
      const angle = (i / 24) * Math.PI * 2
      const r = 54 + Math.sin(i * 2.3) * 4
      const x = 64 + Math.cos(angle) * r
      const y = 64 + Math.sin(angle) * r * 0.9
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()
    noShadow(ctx)
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'
    ctx.lineWidth = 2
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(64 + Math.cos(angle) * 10, 64 + Math.sin(angle) * 9)
      ctx.lineTo(64 + Math.cos(angle) * 50, 64 + Math.sin(angle) * 45)
      ctx.stroke()
    }
  })

  add(WALL_KEYS[2], 128, 128, (ctx) => {
    // A staghorn thicket: several clumps of fingers, lighter at the tips.
    const rand = seeded(41)
    softShadow(ctx, 8, 4, 6)
    ctx.lineCap = 'round'
    for (const [cx, cy, base, tip] of [
      [44, 48, 0xc0567a, 0xffb3cf],
      [84, 58, 0x8a5cc2, 0xd9c2ff],
      [56, 88, 0xd06a4c, 0xffc2a8],
    ] as const) {
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2 + rand() * 0.6
        const reach = 18 + rand() * 12
        const x = cx + Math.cos(angle) * reach
        const y = cy + Math.sin(angle) * reach
        ctx.strokeStyle = rgba(base)
        ctx.lineWidth = 8
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(x, y)
        ctx.stroke()
        ctx.fillStyle = rgba(tip)
        ctx.beginPath()
        ctx.arc(x, y, 4.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  })

  add(WALL_KEYS[3], 128, 128, (ctx) => {
    // Tube sponges: open tubes seen from above, each with a dark hollow.
    const rand = seeded(57)
    for (let i = 0; i < 6; i++) {
      const x = 30 + rand() * 68
      const y = 30 + rand() * 68
      const r = 11 + rand() * 9
      softShadow(ctx, 8, 4, 6)
      const tube = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r)
      tube.addColorStop(0, rgba(0xffd6a0))
      tube.addColorStop(1, rgba(i % 2 ? 0xe0803c : 0xc9566b))
      ctx.fillStyle = tube
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      noShadow(ctx)
      ctx.fillStyle = 'rgba(40,10,20,0.75)'
      ctx.beginPath()
      ctx.arc(x + 1, y + 1, r * 0.5, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  // A sea fan: a fine lattice spreading from its stem. Its root is at the bottom middle.
  add(ART.fan, 96, 96, (ctx) => {
    softShadow(ctx, 6, 3, 5)
    ctx.strokeStyle = rgba(0xff8a5c)
    ctx.lineCap = 'round'
    ctx.lineWidth = 3
    for (let i = 0; i < 9; i++) {
      const angle = -Math.PI / 2 + (i - 4) * 0.28
      ctx.beginPath()
      ctx.moveTo(48, 92)
      ctx.quadraticCurveTo(
        48 + Math.cos(angle) * 30,
        92 + Math.sin(angle) * 40,
        48 + Math.cos(angle) * 44,
        92 + Math.sin(angle) * 84,
      )
      ctx.stroke()
    }
    noShadow(ctx)
    ctx.strokeStyle = 'rgba(255,190,150,0.7)'
    ctx.lineWidth = 1.5
    for (let r = 24; r < 84; r += 12) {
      ctx.beginPath()
      ctx.arc(48, 92, r, -Math.PI / 2 - 1.15, -Math.PI / 2 + 1.15)
      ctx.stroke()
    }
  })

  // A small fish seen from above, facing right; drawn pale so a tint can colour a whole school.
  add(ART.fish, 32, 16, (ctx) => {
    const body = ctx.createLinearGradient(0, 0, 0, 16)
    body.addColorStop(0, rgba(0xffffff))
    body.addColorStop(1, rgba(0xc8d8e0))
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.moveTo(2, 2)
    ctx.lineTo(9, 8)
    ctx.lineTo(2, 14)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(18, 8, 12, 5.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = rgba(0x062c55)
    ctx.beginPath()
    ctx.arc(25, 6.5, 1.4, 0, Math.PI * 2)
    ctx.arc(25, 9.5, 1.4, 0, Math.PI * 2)
    ctx.fill()
  })

  // A speck of plankton, soft-edged.
  add(ART.speck, 8, 8, (ctx) => {
    const dot = ctx.createRadialGradient(4, 4, 0, 4, 4, 4)
    dot.addColorStop(0, 'rgba(235,252,255,1)')
    dot.addColorStop(1, 'rgba(235,252,255,0)')
    ctx.fillStyle = dot
    ctx.fillRect(0, 0, 8, 8)
  })
}

// Turtle -----------------------------------------------------------------------

function buildTurtle(add: AddFrame, { shell, edge, inner }: ShellColours) {
  // The head, facing up, with spotted skin and shiny eyes.
  add(ART.head, 36, 40, (ctx) => {
    const skin = ctx.createRadialGradient(15, 16, 2, 18, 22, 16)
    skin.addColorStop(0, rgba(mix(SKIN, 0xffffff, 0.35)))
    skin.addColorStop(1, rgba(SKIN_DARK))
    ctx.fillStyle = skin
    ctx.beginPath()
    ctx.ellipse(18, 22, 12, 15, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(30,90,50,0.35)'
    for (const [x, y, r] of [
      [18, 28, 3],
      [12, 31, 2],
      [24, 31, 2],
      [18, 22, 2],
    ]) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    for (const x of [11, 25]) {
      ctx.fillStyle = rgba(0x062c55)
      ctx.beginPath()
      ctx.arc(x, 15, 3.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(x - 1, 14, 1.3, 0, Math.PI * 2)
      ctx.fill()
    }
  })

  // Flippers point right from their root; the left ones are the same image mirrored.
  const flipper = (key: string, w: number, h: number) =>
    add(key, w, h, (ctx) => {
      const mid = h / 2
      const fill = ctx.createLinearGradient(0, 0, w, 0)
      fill.addColorStop(0, rgba(SKIN_DARK))
      fill.addColorStop(0.5, rgba(SKIN))
      fill.addColorStop(1, rgba(mix(SKIN, 0xffffff, 0.2)))
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.moveTo(2, mid - h * 0.3)
      ctx.quadraticCurveTo(w * 0.6, -h * 0.05, w - 2, mid + h * 0.12)
      ctx.quadraticCurveTo(w * 0.55, h * 0.95, 2, mid + h * 0.3)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(30,90,50,0.5)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = 'rgba(30,90,50,0.3)'
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath()
        ctx.arc(w * (0.2 + i * 0.17), mid + 1, 1.8, 0, Math.PI * 2)
        ctx.fill()
      }
    })
  flipper(ART.frontFlipper, 48, 24)
  flipper(ART.backFlipper, 28, 16)

  // The shell, with the tail under it.
  add(ART.shell, 84, 104, (ctx) => {
    const cx = 42
    const cy = 48
    // Tail.
    ctx.fillStyle = rgba(SKIN_DARK)
    ctx.beginPath()
    ctx.moveTo(cx - 6, cy + 30)
    ctx.lineTo(cx + 6, cy + 30)
    ctx.lineTo(cx, cy + 46)
    ctx.closePath()
    ctx.fill()

    // Shell, lit from the top left.
    const body = ctx.createRadialGradient(cx - 6, cy - 10, 4, cx, cy, 38)
    body.addColorStop(0, rgba(mix(shell, inner, 0.45)))
    body.addColorStop(0.65, rgba(shell))
    body.addColorStop(1, rgba(edge))
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.ellipse(cx, cy, 28, 34, 0, 0, Math.PI * 2)
    ctx.fill()

    // Scutes: a row down the middle and two down each side, clipped to the shell.
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(cx, cy, 25, 31, 0, 0, Math.PI * 2)
    ctx.clip()
    const plate = (x: number, y: number, w: number, h: number) => {
      ctx.beginPath()
      ctx.moveTo(x, y - h / 2)
      ctx.lineTo(x + w / 2, y - h / 4)
      ctx.lineTo(x + w / 2, y + h / 4)
      ctx.lineTo(x, y + h / 2)
      ctx.lineTo(x - w / 2, y + h / 4)
      ctx.lineTo(x - w / 2, y - h / 4)
      ctx.closePath()
      const shine = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2)
      shine.addColorStop(0, rgba(mix(inner, 0xffffff, 0.25), 0.9))
      shine.addColorStop(1, rgba(inner, 0.55))
      ctx.fillStyle = shine
      ctx.fill()
      ctx.strokeStyle = rgba(edge, 0.7)
      ctx.lineWidth = 2
      ctx.stroke()
    }
    for (const y of [-19, 0, 19]) plate(cx, cy + y, 17, 19)
    for (const side of [-1, 1]) {
      for (const y of [-10, 10]) plate(cx + side * 17, cy + y, 15, 20)
    }
    ctx.restore()

    // Rim and a soft highlight.
    ctx.strokeStyle = rgba(edge)
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(cx, cy, 27.5, 33.5, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.beginPath()
    ctx.ellipse(cx - 9, cy - 14, 7, 12, -0.5, 0, Math.PI * 2)
    ctx.fill()
  })
}
