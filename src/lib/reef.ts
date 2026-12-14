// The class reef (game-design §11). Class stars unlock items (class_reef_average, reef_items_for
// on the server); students spend their own coins to put them on the reef (buy_reef_item etc. in
// the reef shop migration). This mirrors the server's numbers for the page.

import { dueAtFromDateInput, isPast } from '@/lib/dates'
import { STUDENT_CAP } from '@/lib/reefWorld'
import type { DistrictId, PlotSize } from '@/lib/reefWorld'

/** Average stars per student at which each reef unlock happens (12 in all). */
export const REEF_THRESHOLDS = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15] as const

export type ReefKind = 'creature' | 'decor' | 'water'

export type ReefCatalogItem = {
  id: string
  kind: ReefKind
  name: string
  price: number
  /** How many class unlocks it needs (classes.reef_unlocked). */
  unlock: number
  /** Buildings stand on a plot of this size; null = free decor or water. */
  size: PlotSize | null
  /** The district whose shop shelf it is on. */
  district: DistrictId
}

// Same rows, same order, as the reef shop migration's seed (a test checks).
export const REEF_CATALOG: ReefCatalogItem[] = [
  {
    id: 'seagrass',
    kind: 'creature',
    name: 'Seagrass',
    price: 15,
    unlock: 1,
    size: null,
    district: 'coral-gardens',
  },
  {
    id: 'brain-coral',
    kind: 'creature',
    name: 'Brain coral',
    price: 20,
    unlock: 2,
    size: null,
    district: 'coral-gardens',
  },
  {
    id: 'clownfish',
    kind: 'creature',
    name: 'Clownfish',
    price: 25,
    unlock: 3,
    size: null,
    district: 'coral-gardens',
  },
  {
    id: 'starfish',
    kind: 'creature',
    name: 'Starfish',
    price: 25,
    unlock: 4,
    size: null,
    district: 'coral-gardens',
  },
  {
    id: 'staghorn-coral',
    kind: 'creature',
    name: 'Staghorn coral',
    price: 30,
    unlock: 5,
    size: null,
    district: 'coral-gardens',
  },
  {
    id: 'blue-tang',
    kind: 'creature',
    name: 'Blue tang',
    price: 35,
    unlock: 6,
    size: null,
    district: 'kelp-forest',
  },
  {
    id: 'kelp',
    kind: 'creature',
    name: 'Kelp',
    price: 35,
    unlock: 7,
    size: null,
    district: 'kelp-forest',
  },
  {
    id: 'sea-fan',
    kind: 'creature',
    name: 'Sea fan',
    price: 40,
    unlock: 8,
    size: null,
    district: 'coral-gardens',
  },
  {
    id: 'seahorse',
    kind: 'creature',
    name: 'Seahorse',
    price: 45,
    unlock: 9,
    size: null,
    district: 'coral-gardens',
  },
  {
    id: 'minnows',
    kind: 'creature',
    name: 'School of minnows',
    price: 50,
    unlock: 10,
    size: null,
    district: 'coral-gardens',
  },
  {
    id: 'octopus',
    kind: 'creature',
    name: 'Octopus',
    price: 60,
    unlock: 11,
    size: null,
    district: 'deep-trench',
  },
  {
    id: 'sea-turtle',
    kind: 'creature',
    name: 'Sea turtle',
    price: 70,
    unlock: 12,
    size: null,
    district: 'kelp-forest',
  },
  {
    id: 'treasure-chest',
    kind: 'decor',
    name: 'Treasure chest',
    price: 30,
    unlock: 0,
    size: null,
    district: 'wreck-yard',
  },
  {
    id: 'sandcastle',
    kind: 'decor',
    name: 'Sandcastle',
    price: 45,
    unlock: 3,
    size: null,
    district: 'home',
  },
  {
    id: 'shipwreck',
    kind: 'decor',
    name: 'Shipwreck',
    price: 80,
    unlock: 6,
    size: null,
    district: 'wreck-yard',
  },
  {
    id: 'sunlit',
    kind: 'water',
    name: 'Sunlit shallows',
    price: 60,
    unlock: 2,
    size: null,
    district: 'home',
  },
  {
    id: 'twilight',
    kind: 'water',
    name: 'Twilight',
    price: 80,
    unlock: 5,
    size: null,
    district: 'home',
  },
  {
    id: 'glow-night',
    kind: 'water',
    name: 'Glowing night',
    price: 100,
    unlock: 9,
    size: null,
    district: 'home',
  },
  {
    id: 'bench',
    kind: 'decor',
    name: 'Bench',
    price: 25,
    unlock: 1,
    size: 'small',
    district: 'home',
  },
  {
    id: 'bubble-fountain',
    kind: 'decor',
    name: 'Bubble fountain',
    price: 40,
    unlock: 2,
    size: 'small',
    district: 'home',
  },
  {
    id: 'library',
    kind: 'decor',
    name: 'Library',
    price: 130,
    unlock: 5,
    size: 'medium',
    district: 'home',
  },
  {
    id: 'arcade',
    kind: 'decor',
    name: 'Arcade',
    price: 140,
    unlock: 6,
    size: 'medium',
    district: 'home',
  },
  {
    id: 'beach-ball',
    kind: 'decor',
    name: 'Beach ball',
    price: 25,
    unlock: 1,
    size: 'small',
    district: 'sports-cove',
  },
  {
    id: 'swim-lanes',
    kind: 'decor',
    name: 'Swim lanes',
    price: 120,
    unlock: 5,
    size: 'medium',
    district: 'sports-cove',
  },
  {
    id: 'skate-ramp',
    kind: 'decor',
    name: 'Skate ramp',
    price: 140,
    unlock: 7,
    size: 'medium',
    district: 'sports-cove',
  },
  {
    id: 'basketball-court',
    kind: 'decor',
    name: 'Basketball court',
    price: 200,
    unlock: 9,
    size: 'large',
    district: 'sports-cove',
  },
  {
    id: 'lantern',
    kind: 'decor',
    name: 'Lantern',
    price: 30,
    unlock: 2,
    size: 'small',
    district: 'wellness-grotto',
  },
  {
    id: 'meditation-garden',
    kind: 'decor',
    name: 'Meditation garden',
    price: 100,
    unlock: 4,
    size: 'medium',
    district: 'wellness-grotto',
  },
  {
    id: 'bubble-spa',
    kind: 'decor',
    name: 'Bubble spa',
    price: 150,
    unlock: 7,
    size: 'medium',
    district: 'wellness-grotto',
  },
  {
    id: 'yoga-studio',
    kind: 'decor',
    name: 'Yoga studio',
    price: 180,
    unlock: 8,
    size: 'large',
    district: 'wellness-grotto',
  },
  {
    id: 'painting-studio',
    kind: 'decor',
    name: 'Painting studio',
    price: 110,
    unlock: 5,
    size: 'medium',
    district: 'arts-reef',
  },
  {
    id: 'gallery',
    kind: 'decor',
    name: 'Gallery',
    price: 190,
    unlock: 9,
    size: 'large',
    district: 'arts-reef',
  },
  {
    id: 'concert-stage',
    kind: 'decor',
    name: 'Concert stage',
    price: 250,
    unlock: 11,
    size: 'large',
    district: 'arts-reef',
  },
  {
    id: 'ice-cream-cart',
    kind: 'decor',
    name: 'Ice cream cart',
    price: 60,
    unlock: 2,
    size: 'small',
    district: 'cafe-row',
  },
  {
    id: 'bakery',
    kind: 'decor',
    name: 'Bakery',
    price: 110,
    unlock: 4,
    size: 'medium',
    district: 'cafe-row',
  },
  {
    id: 'coffee-reef-cafe',
    kind: 'decor',
    name: 'Coffee reef café',
    price: 160,
    unlock: 8,
    size: 'large',
    district: 'cafe-row',
  },
  {
    id: 'lighthouse',
    kind: 'decor',
    name: 'Lighthouse',
    price: 120,
    unlock: 6,
    size: 'medium',
    district: 'wreck-yard',
  },
  {
    id: 'treasure-vault',
    kind: 'decor',
    name: 'Treasure vault',
    price: 250,
    unlock: 12,
    size: 'large',
    district: 'wreck-yard',
  },
  {
    id: 'hammock',
    kind: 'decor',
    name: 'Hammock',
    price: 40,
    unlock: 1,
    size: 'small',
    district: 'kelp-forest',
  },
  {
    id: 'kelp-treehouse',
    kind: 'decor',
    name: 'Kelp treehouse',
    price: 100,
    unlock: 3,
    size: 'medium',
    district: 'kelp-forest',
  },
  {
    id: 'observatory',
    kind: 'decor',
    name: 'Observatory',
    price: 220,
    unlock: 10,
    size: 'large',
    district: 'deep-trench',
  },
]

export const reefCatalogItem = (id: string) => REEF_CATALOG.find((i) => i.id === id)

/** The free starter buildings (claim_reef_starter): one per student per class, no coins needed. */
export const STARTER_ITEMS = ['bench', 'beach-ball', 'hammock', 'lantern'] as const

/** Limits buy_reef_item enforces on placed things (water doesn't count). */
export const REEF_PER_STUDENT = STUDENT_CAP
const REEF_MAX_LEVEL = 3

/** How many unlocks an average earns. */
export function reefItemsFor(average: number): number {
  return REEF_THRESHOLDS.filter((t) => average >= t).length
}

/** Upgrading from `level` costs the item's price times the level (25 → 25, then 50). */
export function upgradeCost(item: ReefCatalogItem, level: number): number | null {
  return level >= REEF_MAX_LEVEL || item.kind === 'water' ? null : item.price * level
}

/** The next unlock: the average it needs and what it opens, or null when everything is open. */
export function nextUnlock(unlocked: number): { at: number; items: string[] } | null {
  if (unlocked >= REEF_THRESHOLDS.length) return null
  return {
    at: REEF_THRESHOLDS[unlocked],
    items: REEF_CATALOG.filter((i) => i.unlock === unlocked + 1).map((i) => i.name),
  }
}

/** What a reef shop item's button says, and whether it can be bought now. */
export function shopLabel(
  item: ReefCatalogItem,
  state: { unlocked: number; water: string; coins: number; full: boolean; paused: boolean },
): { label: string; canBuy: boolean } {
  const needs = REEF_THRESHOLDS[item.unlock - 1]
  const label = state.paused
    ? 'Paused'
    : item.unlock > state.unlocked
      ? `Class needs ${needs} ${needs === 1 ? 'star' : 'stars'}`
      : item.kind === 'water' && state.water === item.id
        ? 'In use'
        : item.kind !== 'water' && state.full
          ? 'Reef limit reached'
          : item.price > state.coins
            ? `Need ${item.price - state.coins} more`
            : 'Buy'
  return { label, canBuy: label === 'Buy' }
}

/** One thing on a class's reef, from class_reef_items(). Water has no position. */
export type ReefPlacement = {
  id: string
  itemId: string
  x: number | null
  y: number | null
  level: number
  addedBy: string | null
  mine: boolean
  spent: number
  /** The plot a building stands on, null for free decor. */
  plotId: string | null
  /** When it was bought or last upgraded. */
  changedAt: string
  /** Classmates' cheers, all time. */
  cheers: number
  /** Whether the viewer cheered it today (once a day each). */
  cheeredToday: boolean
}

/** The water in use: the newest water bought, or the classic deep blue. */
export function reefWater(items: readonly ReefPlacement[]): string {
  return items.filter((i) => i.x === null).at(-1)?.itemId ?? 'deep'
}

/** "Next unlock at 2 stars per student: Starfish." */
export function nextUnlockText(unlocked: number, average: number): string {
  const next = nextUnlock(unlocked)
  if (!next) return 'Everything in the reef shop is unlocked!'
  return `Next unlock when the class averages ${next.at} ${next.at === 1 ? 'star' : 'stars'} per student (now ${average}): ${next.items.join(', ')}.`
}

/** The part of the world the reef picture shows: the middle of Home Reef, in world units. */
const PICTURE = { x: 2250, y: 1200, w: 1500, h: 750 }

/** The reef picture's size, in its own units. */
export const REEF_WIDTH = 400
export const REEF_HEIGHT = 200
/** World units per picture unit. */
export const PICTURE_SCALE = PICTURE.w / REEF_WIDTH

export const pictureToWorld = (x: number, y: number) => ({
  x: Math.round(PICTURE.x + PICTURE_SCALE * x),
  y: Math.round(PICTURE.y + PICTURE_SCALE * y),
})
export const worldToPicture = (x: number, y: number) => ({
  x: (x - PICTURE.x) / PICTURE_SCALE,
  y: (y - PICTURE.y) / PICTURE_SCALE,
})

/** How many placed things stand outside the picture, in other parts of the reef world. */
export function outsidePicture(items: readonly ReefPlacement[]): number {
  return items.filter((i) => {
    if (i.x === null || i.y === null) return false
    const at = worldToPicture(i.x, i.y)
    return at.x < 0 || at.x > REEF_WIDTH || at.y < 0 || at.y > REEF_HEIGHT
  }).length
}

/** Turns a pointer position on the scene into reef coordinates. */
export function reefPoint(svg: SVGSVGElement, clientX: number, clientY: number) {
  const box = svg.getBoundingClientRect()
  return {
    x: Math.round(
      Math.min(REEF_WIDTH - 10, Math.max(10, ((clientX - box.left) / box.width) * REEF_WIDTH)),
    ),
    y: Math.round(
      Math.min(REEF_HEIGHT - 10, Math.max(10, ((clientY - box.top) / box.height) * REEF_HEIGHT)),
    ),
  }
}

/** How far a star average is toward a target, as a bar width (0-100). */
export function starPercent(average: number, target: number): number {
  return Math.min(100, (average / target) * 100)
}

/**
 * The class goal's progress line: "Reached!", how many stars are left (to one decimal), or, once
 * the goal's day (`by`, "2026-11-20") is over, that time ran out.
 */
export function goalProgressText(
  average: number,
  target: number,
  by: string | null = null,
  now = new Date(),
): string {
  if (average >= target) return 'Reached!'
  const end = by && dueAtFromDateInput(by)
  if (end && isPast(end, now)) return `Time's up: the class got to ${average}.`
  return `Now ${average}, ${Math.round((target - average) * 10) / 10} to go.`
}
