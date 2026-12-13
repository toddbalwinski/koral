import { useState } from 'react'
import { GAME_SORTS } from '@/lib/gameShelf'
import type { GameSort } from '@/lib/gameShelf'

/** How this person likes a game list sorted, remembered on this device (`key`: teacher or student). */
export function useGameSort(key: string, initial: GameSort) {
  const storageKey = `koral:sort-${key}`
  const [sort, setSort] = useState<GameSort>(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return GAME_SORTS.find((s) => s.id === saved)?.id ?? initial
    } catch {
      return initial
    }
  })
  function change(next: GameSort) {
    setSort(next)
    try {
      localStorage.setItem(storageKey, next)
    } catch {
      // Private windows can refuse storage; the choice still holds for this visit.
    }
  }
  return [sort, change] as const
}
