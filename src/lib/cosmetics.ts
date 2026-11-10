// The cosmetics shop catalogue (context/game-design.md §12). Fixed, visible prices; no rarity,
// random items, or limited stock. The database charges its own copy of these prices
// (cosmetic_items in supabase/migrations/*_cosmetics_shop.sql); a test keeps them in sync.
// Scenes only change colors, from each item's `look`.
import type { GameTemplateId } from '@/lib/types'

export type CosmeticSlot =
  'reef-shell' | 'boat-sail' | 'boat-hull' | 'fish-burst' | 'target-rings' | 'target-cursor'

/** Colors a scene uses instead of its classic ones. */
export type CosmeticLook = Record<string, number | number[]>

export type Cosmetic = {
  id: string
  slot: CosmeticSlot
  game: GameTemplateId
  name: string
  price: number
  look: CosmeticLook
}

/** Which item a student wears in each slot; a missing slot is the classic look. */
export type EquippedCosmetics = Partial<Record<CosmeticSlot, string>>

export const COSMETIC_SLOTS: { slot: CosmeticSlot; game: GameTemplateId; label: string }[] = [
  { slot: 'reef-shell', game: 'reef-runner', label: 'Turtle shell' },
  { slot: 'boat-sail', game: 'boat-race', label: 'Sail' },
  { slot: 'boat-hull', game: 'boat-race', label: 'Hull' },
  { slot: 'fish-burst', game: 'fish-catch', label: 'Catch bubbles' },
  { slot: 'target-rings', game: 'target-shoot', label: 'Target' },
  { slot: 'target-cursor', game: 'target-shoot', label: 'Crosshair' },
]

export const COSMETICS: Cosmetic[] = [
  {
    id: 'shell-sunset',
    slot: 'reef-shell',
    game: 'reef-runner',
    name: 'Sunset shell',
    price: 60,
    look: { shell: 0xe8604f, shellEdge: 0x9c3324, shellInner: 0xffc94d },
  },
  {
    id: 'shell-galaxy',
    slot: 'reef-shell',
    game: 'reef-runner',
    name: 'Galaxy shell',
    price: 100,
    look: { shell: 0x3b2d7a, shellEdge: 0x1c1440, shellInner: 0x8f7bff },
  },
  {
    id: 'sail-striped',
    slot: 'boat-sail',
    game: 'boat-race',
    name: 'Striped sail',
    price: 50,
    look: { sail: [0xffffff, 0x1fb5c9, 0xffffff, 0x1fb5c9] },
  },
  {
    id: 'sail-rainbow',
    slot: 'boat-sail',
    game: 'boat-race',
    name: 'Rainbow sail',
    price: 90,
    look: { sail: [0xff4d6d, 0xffc94d, 0x4fd1a5, 0x3aa8ff, 0x8f7bff] },
  },
  {
    id: 'hull-gold',
    slot: 'boat-hull',
    game: 'boat-race',
    name: 'Gold hull',
    price: 120,
    look: { hull: 0xf2b705 },
  },
  {
    id: 'burst-pink',
    slot: 'fish-burst',
    game: 'fish-catch',
    name: 'Pink bubbles',
    price: 40,
    look: { tints: [0xff8fc7, 0xffffff] },
  },
  {
    id: 'burst-gold',
    slot: 'fish-burst',
    game: 'fish-catch',
    name: 'Gold bubbles',
    price: 70,
    look: { tints: [0xffc94d, 0xfff3b0] },
  },
  {
    id: 'target-starfish',
    slot: 'target-rings',
    game: 'target-shoot',
    name: 'Starfish target',
    price: 70,
    look: { outer: 0xffa94d, inner: 0xfff3b0 },
  },
  {
    id: 'target-lifebuoy',
    slot: 'target-rings',
    game: 'target-shoot',
    name: 'Lifebuoy target',
    price: 70,
    look: { outer: 0xe5484d, inner: 0xffffff },
  },
  {
    id: 'cursor-coral',
    slot: 'target-cursor',
    game: 'target-shoot',
    name: 'Coral crosshair',
    price: 40,
    look: { color: 0xff7f6e },
  },
]

/** The look to draw for a slot, or null for the classic one. */
export function cosmeticLook(
  equipped: EquippedCosmetics | undefined,
  slot: CosmeticSlot,
): CosmeticLook | null {
  const id = equipped?.[slot]
  const item = COSMETICS.find((c) => c.id === id && c.slot === slot)
  return item ? item.look : null
}

export type ShopItemState = 'equipped' | 'owned' | 'can-buy' | 'need-more'

/** How the shop shows one item. */
export function shopState(
  item: Pick<Cosmetic, 'id' | 'price' | 'slot'>,
  student: { owned: ReadonlySet<string>; equipped: EquippedCosmetics; balance: number },
): ShopItemState {
  if (student.equipped[item.slot] === item.id) return 'equipped'
  if (student.owned.has(item.id)) return 'owned'
  return student.balance >= item.price ? 'can-buy' : 'need-more'
}
