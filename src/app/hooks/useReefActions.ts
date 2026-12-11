import { useState } from 'react'
import { canPlaceDecor, freePlotsFor } from '@/games/reef-world/plots'
import { buyReefItem, claimReefStarter, moveReefItem } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import type { ReefCatalogItem, ReefPlacement } from '@/lib/reef'
import { placeItemFor } from '@/lib/reefPlacing'
import type { ReefMode } from '@/lib/reefPlacing'

type Options = {
  classId: string
  /** Everything on the reef (empty until it loads). */
  items: readonly ReefPlacement[]
  paused: boolean
  /** Reload the reef after a change. */
  onChanged: () => void
  /** The free starter was claimed. */
  onStarterClaimed: () => void
}

/**
 * The reef page's actions: buying, placing, moving and the free starter, with the mode they
 * leave (looking or placing), the selected item, and the message or error each leaves.
 */
export function useReefActions({ classId, items, paused, onChanged, onStarterClaimed }: Options) {
  const [balance, setBalance] = useState<number | null>(null)
  const [mode, setMode] = useState<ReefMode>({ kind: 'look' })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const placeItem = placeItemFor(mode)

  /** Runs one change: a returned number is the new coin balance. */
  async function act(work: () => Promise<number | void>, message: string) {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      const left = await work()
      if (typeof left === 'number') setBalance(left)
      setDone(message)
      setMode({ kind: 'look' })
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  /** Buys or moves decor onto a spot. */
  function putAt(spot: { x: number; y: number }) {
    if (busy) return
    if (mode.kind === 'place') {
      const item = mode.item
      void act(() => buyReefItem(classId, item.id, spot), `You added a ${item.name.toLowerCase()}!`)
    } else if (mode.kind === 'move') {
      const item = mode.item
      void act(() => moveReefItem(item.id, spot), 'Moved!')
    }
  }

  /** Buys, claims or moves a building onto a plot. */
  function putOnPlot(plotId: string) {
    const plot = freePlotsFor(placeItem!, items).find((p) => p.id === plotId)
    if (busy || !plot) return
    if (mode.kind === 'place') {
      const item = mode.item
      void act(
        () => buyReefItem(classId, item.id, undefined, plot.id),
        `You built a ${item.name.toLowerCase()}!`,
      )
    } else if (mode.kind === 'starter') {
      const item = mode.item
      void act(async () => {
        await claimReefStarter(classId, item.id, plot.id)
        onStarterClaimed()
      }, `Your free ${item.name.toLowerCase()} is on the reef!`)
    } else if (mode.kind === 'move') {
      const item = mode.item
      void act(() => moveReefItem(item.id, { x: plot.x, y: plot.y }, plot.id), 'Moved!')
    }
  }

  /** A tap on the open sea in the world, while placing decor. */
  function tapSea(spot: { x: number; y: number }) {
    if (!placeItem) return
    if (canPlaceDecor(spot, placeItem, items)) putAt(spot)
    else setError("There's a building in the way. Pick a spot beside it.")
  }

  /** Starts putting something down: clears the last message and the selection. */
  function startPlacing(next: ReefMode) {
    setDone(null)
    setError(null)
    setSelectedId(null)
    setMode(next)
  }

  function buy(item: ReefCatalogItem) {
    if (paused) return
    if (item.kind === 'water') {
      setDone(null)
      setError(null)
      setSelectedId(null)
      void act(() => buyReefItem(classId, item.id), `The reef has ${item.name.toLowerCase()} now!`)
    } else {
      startPlacing({ kind: 'place', item })
    }
  }

  return {
    balance,
    mode,
    setMode,
    placeItem,
    selectedId,
    setSelectedId,
    busy,
    error,
    setError,
    done,
    act,
    putAt,
    putOnPlot,
    tapSea,
    buy,
    startPlacing,
  }
}

export type ReefActions = ReturnType<typeof useReefActions>
