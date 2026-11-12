import type { District } from '@/lib/reefWorld'

export type TourStop = { x: number; y: number; dwellMs: number; name: string }

/** How long the tour lingers in each district. */
const DWELL_MS = 3500

/**
 * The teacher's class tour: round the ring of districts in order (each hop to a neighbour), then
 * back to Home Reef. Stops are at each district's centre, a little above the sand.
 */
export function tourRoute(districts: readonly District[]): TourStop[] {
  const home = districts.find((d) => d.id === 'home')!
  const centre = (d: District) => ({ x: d.x + d.w / 2, y: d.y + d.h * 0.55 })
  const hc = centre(home)
  const ring = districts
    .filter((d) => d.id !== 'home')
    // Clockwise from the top-left corner, by angle around Home.
    .map((d) => ({ d, angle: Math.atan2(centre(d).y - hc.y, centre(d).x - hc.x) }))
    .sort(
      (a, b) =>
        ((a.angle + 2 * Math.PI + Math.PI / 2) % (2 * Math.PI)) -
        ((b.angle + 2 * Math.PI + Math.PI / 2) % (2 * Math.PI)),
    )
    .map(({ d }) => d)
  return [...ring, home].map((d) => ({ ...centre(d), dwellMs: DWELL_MS, name: d.name }))
}
