// The reef world's layout (context/reef-world-design.md): 9 districts on a 3 x 3 grid of
// 2000 x 1000 rectangles, each with fixed building plots. The database seeds the same districts
// and plots (reef_districts, reef_plots in the reef world migration; a test checks they match).

export const WORLD_WIDTH = 6000
export const WORLD_HEIGHT = 3000

export type DistrictId =
  | 'home'
  | 'coral-gardens'
  | 'sports-cove'
  | 'wellness-grotto'
  | 'arts-reef'
  | 'cafe-row'
  | 'wreck-yard'
  | 'kelp-forest'
  | 'deep-trench'

export type PlotSize = 'small' | 'medium' | 'large'

export type Plot = { id: string; district: DistrictId; size: PlotSize; x: number; y: number }

export type District = {
  id: DistrictId
  name: string
  x: number
  y: number
  w: number
  h: number
  /** Water gradient and ground colours (0xRRGGBB) before a water theme is applied. */
  palette: { top: number; bottom: number; ground: number }
}

const W = 2000
const H = 1000

export const DISTRICTS: District[] = [
  {
    id: 'coral-gardens',
    name: 'Coral Gardens',
    x: 0,
    y: 0,
    palette: { top: 0x3fb8c9, bottom: 0x1a7fa8, ground: 0xf3d9a4 },
  },
  {
    id: 'sports-cove',
    name: 'Sports Cove',
    x: W,
    y: 0,
    palette: { top: 0x45b5e8, bottom: 0x1f6fb5, ground: 0xe9c98b },
  },
  {
    id: 'wellness-grotto',
    name: 'Wellness Grotto',
    x: 2 * W,
    y: 0,
    palette: { top: 0x6fb8d6, bottom: 0x3a6fa8, ground: 0xdccdb0 },
  },
  {
    id: 'arts-reef',
    name: 'Arts Reef',
    x: 0,
    y: H,
    palette: { top: 0x7a8fe0, bottom: 0x3d4fa8, ground: 0xe6cfa0 },
  },
  {
    id: 'home',
    name: 'Home Reef',
    x: W,
    y: H,
    palette: { top: 0x2f9fd6, bottom: 0x0f5f9e, ground: 0xf2d7a6 },
  },
  {
    id: 'cafe-row',
    name: 'Café Row',
    x: 2 * W,
    y: H,
    palette: { top: 0x58c4b8, bottom: 0x1f8a8c, ground: 0xf0d6a8 },
  },
  {
    id: 'wreck-yard',
    name: 'Wreck Yard',
    x: 0,
    y: 2 * H,
    palette: { top: 0x2a6f8f, bottom: 0x123a5c, ground: 0xb9a37c },
  },
  {
    id: 'kelp-forest',
    name: 'Kelp Forest',
    x: W,
    y: 2 * H,
    palette: { top: 0x2f9f7a, bottom: 0x145a5a, ground: 0xc4b58a },
  },
  {
    id: 'deep-trench',
    name: 'Deep Trench',
    x: 2 * W,
    y: 2 * H,
    palette: { top: 0x23407a, bottom: 0x081a38, ground: 0x7d8aa0 },
  },
].map((d) => ({ ...d, w: W, h: H })) as District[]

export const PLOT_FOOTPRINT: Record<PlotSize, number> = { small: 120, medium: 220, large: 360 }

// Plot centres relative to a district's top-left corner. Every district gets 2 large, 2 medium and
// 4 small plots; Home Reef keeps its middle free (the old reefs' items are moved there).
const STANDARD: [PlotSize, number, number][] = [
  ['large', 500, 300],
  ['large', 1500, 300],
  ['medium', 300, 750],
  ['medium', 1000, 750],
  ['small', 1450, 760],
  ['small', 1650, 820],
  ['small', 1800, 600],
  ['small', 700, 880],
]
const HOME: [PlotSize, number, number][] = [
  ['medium', 400, 700],
  ['medium', 1600, 700],
  ['small', 150, 200],
  ['small', 1850, 200],
  ['small', 150, 900],
  ['small', 1850, 900],
]

export const PLOTS: Plot[] = DISTRICTS.flatMap((d) =>
  (d.id === 'home' ? HOME : STANDARD).map(([size, rx, ry], i) => ({
    id: `${d.id}-${i + 1}`,
    district: d.id,
    size,
    x: d.x + rx,
    y: d.y + ry,
  })),
)

export const districtById = (id: DistrictId) => DISTRICTS.find((d) => d.id === id)!

/** The district a world point is in (every point of the world is in exactly one). */
export function districtAt(x: number, y: number): DistrictId {
  const d = DISTRICTS.find((d) => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h)
  return (d ?? DISTRICTS[4]).id
}

/** Things a student may have on a class's reef (water doesn't count). */
export const STUDENT_CAP = 8

/** Things a whole class may have: 5 per enrolled student, at least 40, at most 200. */
export const classCap = (enrolled: number) => Math.min(200, Math.max(40, 5 * enrolled))
