import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ReefMinimap } from '@/app/components/ReefMinimap'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import { freePlotsFor } from '@/games/reef-world/plots'
import type { Avatar, ClassAvatar } from '@/lib/avatars'
import type { ReefCatalogItem, ReefPlacement } from '@/lib/reef'
import { DISTRICTS } from '@/lib/reefWorld'

// The world (and Phaser) loads only when someone asks to explore.
const ReefWorld = lazy(() =>
  import('@/app/components/ReefWorld').then((m) => ({ default: m.ReefWorld })),
)

const noop = () => {}

/**
 * The reef world with the page's state wired in: while `placeItem` is being placed, the plots it fits
 * light up (buildings) or the sea waits for a tap (everything else); taps come back as callbacks.
 * Around it: a minimap, "Take me to" buttons, a photo button, and for teachers the class tour.
 */
export function ReefWorldStage({
  items,
  water,
  avatar,
  classmates,
  placeItem = null,
  selectedId,
  label,
  mode = 'student',
  nameTags = true,
  onItem,
  onPlot = noop,
  onSpot = noop,
}: {
  items: ReefPlacement[]
  water: string
  avatar: Avatar | null
  classmates: ClassAvatar[]
  /** The thing being bought or moved, or null when just looking. */
  placeItem?: ReefCatalogItem | null
  selectedId: string | null
  label: string
  mode?: 'student' | 'teacher'
  nameTags?: boolean
  onItem: (placementId: string) => void
  onPlot?: (plotId: string) => void
  onSpot?: (spot: { x: number; y: number }) => void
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
  const [you, setYou] = useState<{ x: number; y: number } | null>(null)
  const [touring, setTouring] = useState(false)
  const [announce, setAnnounce] = useState('')

  useEffect(() => onGameEvent('item-selected', onItem), [onItem])
  useEffect(() => onGameEvent('plot-selected', onPlot), [onPlot])
  useEffect(() => onGameEvent('spot-selected', onSpot), [onSpot])
  useEffect(() => onGameEvent('fish-moved', setYou), [])
  useEffect(() => onGameEvent('tour-stop', ({ name }) => setAnnounce(`Now visiting ${name}.`)), [])
  useEffect(
    () =>
      onGameEvent('tour-ended', () => {
        setTouring(false)
        setAnnounce('Tour over.')
      }),
    [],
  )
  // Photo mode: the world answers with a PNG, which downloads.
  useEffect(
    () =>
      onGameEvent('photo-taken', (url) => {
        const a = document.createElement('a')
        a.href = url
        a.download = `${label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`
        a.click()
      }),
    [label],
  )
  // Leaving mid-tour stops it.
  useEffect(() => () => emitGameEvent('tour', false), [])

  const go = (to: { x: number; y: number }) => emitGameEvent('swim-to', to)

  return (
    <>
      <div className="reef-world-wrap">
        <Suspense fallback={<p className="muted">Loading the reef world…</p>}>
          <ReefWorld
            live={live}
            water={water}
            avatar={avatar}
            classmates={classmates}
            lowDetail={false}
            mode={mode}
            nameTags={nameTags}
            label={label}
          />
        </Suspense>
        <ReefMinimap items={items} you={you} onGo={go} />
      </div>
      <div className="reef-world-tools">
        <nav className="reef-goto" aria-label="Take me to a district">
          <span className="muted">Take me to</span>
          {DISTRICTS.map((d) => (
            <button
              key={d.id}
              type="button"
              className="button button--ghost button--small"
              onClick={() => go({ x: d.x + d.w / 2, y: d.y + d.h * 0.55 })}
            >
              {d.name}
            </button>
          ))}
        </nav>
        <div className="reef-world-actions">
          {mode === 'teacher' && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={() => {
                emitGameEvent('tour', !touring)
                setTouring(!touring)
                setAnnounce(touring ? 'Tour stopped.' : 'Starting the tour.')
              }}
            >
              {touring ? 'Stop the tour' : 'Take the class tour'}
            </button>
          )}
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={() => emitGameEvent('photo', null)}
          >
            Take a photo
          </button>
        </div>
        <p className="visually-hidden" aria-live="polite">
          {announce}
        </p>
      </div>
    </>
  )
}
