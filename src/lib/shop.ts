// The signed-in student's cosmetics (context/game-design.md §12). Buying and equipping go through
// buy_cosmetic() and equip_cosmetic(), which check ownership and coins on the server.
import type { CosmeticSlot, EquippedCosmetics } from '@/lib/cosmetics'
import { myCoinBalance } from '@/lib/games'
import { supabase } from '@/lib/supabase'

export type MyCosmetics = {
  balance: number
  owned: Set<string>
  equipped: EquippedCosmetics
}

/** Coins, owned items, and what's worn in each slot (RLS returns only the caller's rows). */
export async function loadMyCosmetics(): Promise<MyCosmetics> {
  const [balance, owned, equipped] = await Promise.all([
    myCoinBalance(),
    supabase.from('student_cosmetics').select('item_id'),
    supabase.from('student_equipped').select('slot, item_id'),
  ])
  if (owned.error) throw owned.error
  if (equipped.error) throw equipped.error
  return {
    balance,
    owned: new Set(owned.data.map((row) => row.item_id)),
    equipped: Object.fromEntries(equipped.data.map((row) => [row.slot, row.item_id])),
  }
}

/** Buys an item; returns the coins left. Fails if it's owned already or costs too much. */
export async function buyCosmetic(itemId: string): Promise<number> {
  const { data, error } = await supabase.rpc('buy_cosmetic', { item_id: itemId })
  if (error) throw error
  return data
}

/** Wears an owned item in its slot, or the classic look with null. */
export async function equipCosmetic(slot: CosmeticSlot, itemId: string | null): Promise<void> {
  // null (the classic look) is valid; generated types can't express nullable Postgres arguments.
  const { error } = await supabase.rpc('equip_cosmetic', { slot, item_id: itemId as string })
  if (error) throw error
}
