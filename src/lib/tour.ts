// The first-visit walkthrough: which steps to show, where the card goes, and whether it was seen.
// The component (src/app/components/Tour.tsx) finds each step's element by its data-tour attribute.

/** Also the values of profiles.tours_seen. */
export type TourId = 'teacher' | 'student'

export type TourStep = {
  /** Matches `data-tour="<target>"` on the element to spotlight. */
  target: string
  title: string
  body: string
}

export type Box = { top: number; left: number; width: number; height: number }

const key = (id: TourId) => `koral:tour-${id}`

/** True once this device showed the tour (the account remembers too: profiles.tours_seen). */
export function tourSeen(id: TourId): boolean {
  try {
    return localStorage.getItem(key(id)) === 'done'
  } catch {
    return true // storage blocked: never nag on every visit
  }
}

export function markTourSeen(id: TourId): void {
  try {
    localStorage.setItem(key(id), 'done')
  } catch {
    // Storage blocked: the account still remembers.
  }
}

/**
 * Where the step card goes: below the target if it fits, else above, else beside it (right, then
 * left), else over the target's top. Always kept inside the viewport with a margin.
 */
export function placeCard(
  target: Box,
  card: { width: number; height: number },
  view: { width: number; height: number },
  gap = 14,
  margin = 12,
): { top: number; left: number; side: 'below' | 'above' | 'right' | 'left' | 'over' } {
  const clampX = (x: number) => Math.min(Math.max(x, margin), view.width - card.width - margin)
  const clampY = (y: number) => Math.min(Math.max(y, margin), view.height - card.height - margin)
  const centredX = clampX(target.left + target.width / 2 - card.width / 2)
  const centredY = clampY(target.top + target.height / 2 - card.height / 2)

  const below = target.top + target.height + gap
  if (below + card.height + margin <= view.height)
    return { top: below, left: centredX, side: 'below' }
  const above = target.top - gap - card.height
  if (above >= margin) return { top: above, left: centredX, side: 'above' }
  const right = target.left + target.width + gap
  if (right + card.width + margin <= view.width)
    return { top: centredY, left: right, side: 'right' }
  const left = target.left - gap - card.width
  if (left >= margin) return { top: centredY, left, side: 'left' }
  return { top: clampY(target.top + margin), left: centredX, side: 'over' }
}
