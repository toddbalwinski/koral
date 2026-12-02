import type { Avatar } from '@/lib/avatars'

// One drawing of a student's fish, as a list of simple shapes. Phaser paints it into a texture
// (games/reef-world/fish.ts) and the avatar editor paints the same list as an SVG, so the preview
// always matches the swimmer. The fish faces right; the picture is FISH_W x FISH_H.

export const FISH_W = 96
/** Room above the fish for hats. */
const HEADROOM = 16
export const FISH_H = 64 + HEADROOM

export type Shape =
  | { t: 'ellipse'; x: number; y: number; w: number; h: number; fill: string; alpha?: number }
  | { t: 'circle'; x: number; y: number; r: number; fill: string; alpha?: number }
  | { t: 'poly'; pts: [number, number][]; fill: string; alpha?: number }

/** Mixes a #rrggbb colour toward black (amount < 0) or white (amount > 0). */
function shade(hex: string, amount: number): string {
  const target = amount < 0 ? 0 : 255
  const t = Math.abs(amount)
  const channel = (i: number) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
    return Math.round(c + (target - c) * t)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(0)}${channel(1)}${channel(2)}`
}

type Species = {
  /** Body, fins and tail for a colour. */
  body: (colour: string) => Shape[]
  eye: [number, number]
  /** Top of the head, where hats sit. */
  headTop: number
  /** Half the body's height at x (for stripes that stay inside the body), 0 outside. */
  halfHeight: (x: number) => number
}

const ellipseHalf = (cx: number, w: number, h: number) => (x: number) => {
  const u = (x - cx) / (w / 2)
  return Math.abs(u) >= 1 ? 0 : (h / 2) * Math.sqrt(1 - u * u)
}

const SPECIES: Record<Avatar['species'], Species> = {
  tang: {
    body: (c) => [
      {
        t: 'poly',
        pts: [
          [16, 38],
          [2, 22],
          [2, 54],
        ],
        fill: shade(c, -0.25),
      },
      {
        t: 'poly',
        pts: [
          [28, 24],
          [42, 10],
          [60, 24],
        ],
        fill: shade(c, -0.25),
      },
      { t: 'ellipse', x: 46, y: 38, w: 64, h: 34, fill: c },
      { t: 'ellipse', x: 50, y: 44, w: 20, h: 9, fill: shade(c, -0.25) },
    ],
    eye: [68, 33],
    headTop: 21,
    halfHeight: ellipseHalf(46, 64, 34),
  },
  clownfish: {
    body: (c) => [
      {
        t: 'poly',
        pts: [
          [18, 38],
          [4, 24],
          [4, 52],
        ],
        fill: shade(c, -0.25),
      },
      {
        t: 'poly',
        pts: [
          [34, 21],
          [46, 8],
          [64, 21],
        ],
        fill: shade(c, -0.25),
      },
      { t: 'ellipse', x: 48, y: 38, w: 60, h: 40, fill: c },
      { t: 'ellipse', x: 52, y: 47, w: 18, h: 9, fill: shade(c, -0.25) },
    ],
    eye: [68, 32],
    headTop: 18,
    halfHeight: ellipseHalf(48, 60, 40),
  },
  pufferfish: {
    body: (c) => [
      {
        t: 'poly',
        pts: [
          [24, 38],
          [12, 28],
          [12, 48],
        ],
        fill: shade(c, -0.25),
      },
      {
        t: 'poly',
        pts: [
          [40, 16],
          [46, 6],
          [52, 16],
        ],
        fill: shade(c, -0.35),
      },
      {
        t: 'poly',
        pts: [
          [56, 18],
          [64, 10],
          [66, 22],
        ],
        fill: shade(c, -0.35),
      },
      {
        t: 'poly',
        pts: [
          [40, 60],
          [46, 58],
          [52, 60],
        ],
        fill: shade(c, -0.35),
      },
      { t: 'ellipse', x: 50, y: 38, w: 50, h: 46, fill: c },
      { t: 'ellipse', x: 52, y: 50, w: 28, h: 14, fill: shade(c, 0.45) },
    ],
    eye: [66, 31],
    headTop: 15,
    halfHeight: ellipseHalf(50, 50, 46),
  },
  angelfish: {
    body: (c) => [
      {
        t: 'poly',
        pts: [
          [22, 38],
          [8, 26],
          [8, 50],
        ],
        fill: shade(c, -0.25),
      },
      {
        t: 'poly',
        pts: [
          [40, 20],
          [36, 2],
          [60, 18],
        ],
        fill: shade(c, -0.25),
      },
      {
        t: 'poly',
        pts: [
          [40, 56],
          [36, 62],
          [58, 58],
        ],
        fill: shade(c, -0.25),
      },
      {
        t: 'poly',
        pts: [
          [22, 38],
          [48, 14],
          [80, 36],
          [48, 62],
        ],
        fill: c,
      },
    ],
    eye: [66, 33],
    headTop: 19,
    halfHeight: (x) => Math.max(0, 24 * (1 - Math.abs(x - 50) / 30)),
  },
}

/** The shapes of an avatar, back to front. */
export function fishShapes(a: Avatar): Shape[] {
  return drawFish(a).map((s) =>
    s.t === 'poly'
      ? { ...s, pts: s.pts.map(([x, y]) => [x, y + HEADROOM] as [number, number]) }
      : { ...s, y: s.y + HEADROOM },
  )
}

function drawFish(a: Avatar): Shape[] {
  const sp = SPECIES[a.species]
  const shapes = sp.body(a.colour)
  const dark = shade(a.colour, -0.4)

  if (a.pattern === 'stripes') {
    for (const x of [38, 50, 62]) {
      const h = sp.halfHeight(x) * 0.9
      if (h > 0) shapes.push({ t: 'ellipse', x, y: 38, w: 5, h: h * 2, fill: dark, alpha: 0.55 })
    }
  } else if (a.pattern === 'spots') {
    for (const [x, y, r] of [
      [40, 32, 4],
      [52, 42, 3.5],
      [32, 40, 3],
      [56, 28, 3],
    ] as const) {
      shapes.push({ t: 'circle', x, y, r, fill: dark, alpha: 0.55 })
    }
  }

  const [ex, ey] = sp.eye
  shapes.push(
    { t: 'circle', x: ex, y: ey, r: 5.5, fill: '#ffffff' },
    { t: 'circle', x: ex + 1.2, y: ey, r: 2.8, fill: '#10243d' },
  )

  const top = sp.headTop
  switch (a.accessory) {
    case 'sunglasses':
      shapes.push(
        { t: 'ellipse', x: ex, y: ey, w: 14, h: 10, fill: '#111827' },
        {
          t: 'poly',
          pts: [
            [ex - 14, ey - 3],
            [ex - 6, ey - 3],
            [ex - 6, ey],
          ],
          fill: '#111827',
        },
      )
      break
    case 'bow-tie': {
      const x = ex - 8
      const y = ey + 14
      shapes.push(
        {
          t: 'poly',
          pts: [
            [x, y],
            [x - 9, y - 6],
            [x - 9, y + 6],
          ],
          fill: '#dc2626',
        },
        {
          t: 'poly',
          pts: [
            [x, y],
            [x + 9, y - 6],
            [x + 9, y + 6],
          ],
          fill: '#dc2626',
        },
        { t: 'circle', x, y, r: 2.5, fill: '#991b1b' },
      )
      break
    }
    case 'top-hat':
      shapes.push(
        { t: 'ellipse', x: ex - 8, y: top + 1, w: 26, h: 5, fill: '#1f2937' },
        {
          t: 'poly',
          pts: [
            [ex - 16, top],
            [ex - 16, top - 15],
            [ex, top - 15],
            [ex, top],
          ],
          fill: '#1f2937',
        },
        {
          t: 'poly',
          pts: [
            [ex - 16, top - 4],
            [ex, top - 4],
            [ex, top - 1],
            [ex - 16, top - 1],
          ],
          fill: '#dc2626',
        },
      )
      break
    case 'party-hat':
      shapes.push(
        {
          t: 'poly',
          pts: [
            [ex - 16, top + 1],
            [ex - 4, top - 18],
            [ex + 2, top + 1],
          ],
          fill: '#a855f7', // taste-skill-ignore: drawing colour (a fish part)
        },
        { t: 'circle', x: ex - 4, y: top - 18, r: 3, fill: '#fde047' },
        { t: 'circle', x: ex - 8, y: top - 7, r: 1.8, fill: '#fde047' },
      )
      break
    case 'crown':
      shapes.push({
        t: 'poly',
        pts: [
          [ex - 16, top + 1],
          [ex - 16, top - 12],
          [ex - 11, top - 5],
          [ex - 7, top - 14],
          [ex - 3, top - 5],
          [ex + 1, top - 12],
          [ex + 1, top + 1],
        ],
        fill: '#facc15',
      })
      break
    case 'headphones':
      shapes.push(
        {
          t: 'poly',
          pts: [
            [ex - 18, top + 10],
            [ex - 16, top - 4],
            [ex - 6, top - 10],
            [ex + 4, top - 4],
            [ex + 6, top + 10],
            [ex + 3, top + 10],
            [ex + 1, top - 2],
            [ex - 6, top - 6],
            [ex - 13, top - 2],
            [ex - 15, top + 10],
          ],
          fill: '#374151',
        },
        { t: 'ellipse', x: ex - 16, y: top + 12, w: 9, h: 13, fill: '#ef4444' },
      )
      break
    default:
      break
  }
  return shapes
}
