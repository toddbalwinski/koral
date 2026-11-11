import { lazy, Suspense, useEffect, useMemo } from 'react'
import { onGameEvent } from '@/games/EventBus'
import { freePlotsFor } from '@/games/reef-world/plots'
import type { Avatar, ClassAvatar } from '@/lib/avatars'
import type { ReefCatalogItem, ReefPlacement } from '@/lib/reef'

// The world (and Phaser) loads only when someone asks to explore.
const ReefWorld = lazy(() =>
  import('@/app/components/ReefWorld').then((m) => ({ default: m.ReefWorld })),
)

/**
 * The reef world with the page's state wired in: while `placeItem` is being placed, the plots it fits
 * light up (buildings) or the sea waits for a tap (everything else); taps come back as callbacks.
 */
export function ReefWorldStage({
  items,
  water,
  avatar,
  classmates,
  placeItem,
  selectedId,
  label,
  onItem,
  onPlot,
  onSpot,
}: {
  items: ReefPlacement[]
  water: string
  avatar: Avatar | null
  classmates: ClassAvatar[]
  /** The thing being bought or moved, or null when just looking. */
  placeItem: ReefCatalogItem | null
  selectedId: string | null
  label: string
  onItem: (placementId: string) => void
  onPlot: (plotId: string) => void
  onSpot: (spot: { x: number; y: number }) => void
}) {
  const live = useMemo(
    () => ({
      items,
      highlightPlots: placeItem ? freePlotsFor(placeItem, items).map((p) => p.id) : [],
      pickSpot: placeItem !== null && !placeItem.size,
      selectedId,
    }),
    [items, placeItem, selectedId],
  )
  useEffect(() => onGameEvent('item-selected', onItem), [onItem])
  useEffect(() => onGameEvent('plot-selected', onPlot), [onPlot])
  useEffect(() => onGameEvent('spot-selected', onSpot), [onSpot])

  return (
    <Suspense fallback={<p className="muted">Loading the reef world…</p>}>
      <ReefWorld
        live={live}
        water={water}
        avatar={avatar}
        classmates={classmates}
        lowDetail={false}
        label={label}
      />
    </Suspense>
  )
}
