import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ReefMinimap } from '@/app/components/ReefMinimap'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import { freePlotsFor } from '@/games/reef-world/plots'
import type { Avatar, ClassAvatar } from '@/lib/avatars'
import type { ReefCatalogItem, ReefPlacement } from '@/lib/reef'
import { DISTRICTS } from '@/lib/reefWorld'

// The world (and Phaser) loads only when someone opens it.
const ReefWorld = lazy(() =>
  import('@/app/components/ReefWorld').then((m) => ({ default: m.ReefWorld })),
)

const noop = () => {}

type Props = {
  items: ReefPlacement[]
  water: string
  avatar: Avatar | null
  classmates: ClassAvatar[]
  /** The thing being bought or moved, or null when just looking. */
  placeItem?: ReefCatalogItem | null
  selectedId: string | null
  /** The world's accessible name ("Room 5's reef world"). */
  label: string
  /** Shown top left ("Room 5's reef"). */
  title: string
  /** Leaves the world (Back, or Esc with nothing open). */
  onExit: () => void
  mode?: 'student' | 'teacher'
  nameTags?: boolean
  /** The student's coins, beside the title. */
  coins?: number
  /** What's new since the last visit: how many, and the list (opens from a chip). */
  news?: { count: number; content: ReactNode } | null
  /** The side drawer (the student's shop and starter): its button label and contents. */
  panel?: { label: string; content: ReactNode } | null
  /** Floats at the bottom: what's selected or being placed, and messages. */
  bottom?: ReactNode
  /** A card over the world that must be dealt with first (making your fish). */
  modal?: ReactNode
  /** More buttons for the top-right cluster (Change my fish). */
  actions?: ReactNode
  onItem: (placementId: string) => void
  onPlot?: (plotId: string) => void
  onSpot?: (spot: { x: number; y: number }) => void
}

/**
 * The reef world, immersive: the whole window (and real full screen on request), with a light
 * game-style layer on top. Top left: back, the reef's name and coins, what's new. Top right: go to a
 * district, the drawer (shop), the teacher's tour, a photo, full screen. Bottom: the minimap and a
 * card for what's selected or being placed. Plots light up while a building is being placed (the
 * drawer gets out of the way); the sea waits for a tap while decor is.
 */
export function ReefWorldStage({
  items,
  water,
  avatar,
  classmates,
  placeItem = null,
  selectedId,
  label,
  title,
  onExit,
  mode = 'student',
  nameTags = true,
  coins,
  news = null,
  panel = null,
  bottom,
  modal,
  actions,
  onItem,
  onPlot = noop,
  onSpot = noop,
}: Props) {
  const root = useRef<HTMLDivElement>(null)
  const live = useMemo(
    () => ({
      items,
      highlightPlots: placeItem ? freePlotsFor(placeItem, items).map((p) => p.id) : [],
      pickSpot: placeItem !== null && !placeItem.size,
      selectedId,
      avatar,
    }),
    [items, placeItem, selectedId, avatar],
  )
  const [you, setYou] = useState<{ x: number; y: number } | null>(null)
  const [touring, setTouring] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [drawer, setDrawer] = useState(false)
  const [full, setFull] = useState(false)

  useEffect(() => onGameEvent('item-selected', onItem), [onItem])
  useEffect(() => onGameEvent('plot-selected', onPlot), [onPlot])
  useEffect(() => onGameEvent('spot-selected', onSpot), [onSpot])
  useEffect(() => onGameEvent('fish-moved', setYou), [])
  // Closing a dialog over the world (making your fish) gives the keys back to the world.
  const hadModal = useRef(false)
  useEffect(() => {
    if (hadModal.current && !modal) {
      root.current?.querySelector('canvas')?.focus({ preventScroll: true })
    }
    hadModal.current = Boolean(modal)
  }, [modal])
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
  // Placing something closes the drawer, so the plots (or the sea) can be seen and tapped.
  const [placing, setPlacing] = useState(placeItem)
  if (placeItem !== placing) {
    setPlacing(placeItem)
    if (placeItem) setDrawer(false)
  }
  // The page underneath doesn't scroll while the world is open.
  useEffect(() => {
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = before
    }
  }, [])
  useEffect(() => {
    const update = () => setFull(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  // Esc closes the drawer first, then leaves (in real full screen the browser takes Esc first).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || modal) return
      if (drawer) setDrawer(false)
      else onExit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer, modal, onExit])

  const go = (to: { x: number; y: number }) => emitGameEvent('swim-to', to)

  return createPortal(
    <div className="world" ref={root} role="dialog" aria-modal="true" aria-label={label}>
      <div className="reef-world-wrap">
        <Suspense fallback={<p className="world-loading">Loading the reef world…</p>}>
          <ReefWorld
            live={live}
            water={water}
            classmates={classmates}
            lowDetail={false}
            mode={mode}
            nameTags={nameTags}
            label={label}
          />
        </Suspense>
        <ReefMinimap items={items} you={you} onGo={go} />
      </div>

      <div className="world-hud world-hud--left">
        <button type="button" className="world-button" onClick={onExit}>
          <span aria-hidden="true">←</span> Back to the reef picture
        </button>
        <p className="world-title">
          <strong>{title}</strong>
          {coins !== undefined && (
            <span className="num">
              {coins.toLocaleString()} {coins === 1 ? 'coin' : 'coins'}
            </span>
          )}
        </p>
        {news && news.count > 0 && (
          <details className="world-news">
            <summary className="world-button">{news.count} new since your last visit</summary>
            <div className="world-popover">{news.content}</div>
          </details>
        )}
      </div>

      <div className="world-hud world-hud--right">
        <label className="world-goto">
          <span className="visually-hidden">Take me to a district</span>
          <select
            value=""
            onChange={(e) => {
              const d = DISTRICTS.find((x) => x.id === e.target.value)
              if (d) go({ x: d.x + d.w / 2, y: d.y + d.h * 0.55 })
            }}
          >
            <option value="" disabled>
              Go to…
            </option>
            {DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        {panel && (
          <button
            type="button"
            className="world-button world-button--primary"
            aria-expanded={drawer}
            onClick={() => setDrawer(!drawer)}
          >
            {panel.label}
          </button>
        )}
        {mode === 'teacher' && (
          <button
            type="button"
            className="world-button world-button--primary"
            onClick={() => {
              emitGameEvent('tour', !touring)
              setTouring(!touring)
              setAnnounce(touring ? 'Tour stopped.' : 'Starting the tour.')
            }}
          >
            {touring ? 'Stop the tour' : 'Take the class tour'}
          </button>
        )}
        {actions}
        <button type="button" className="world-button" onClick={() => emitGameEvent('photo', null)}>
          Take a photo
        </button>
        {document.fullscreenEnabled && (
          <button
            type="button"
            className="world-button"
            onClick={() =>
              full ? void document.exitFullscreen() : void root.current?.requestFullscreen()
            }
          >
            {full ? 'Exit full screen' : 'Full screen'}
          </button>
        )}
      </div>

      <p className="world-help" aria-hidden="true">
        <span className="world-help--keys">
          Arrow keys or WASD to swim · Space to dash · click anything to swim to it
        </span>
        <span className="world-help--touch">Drag to swim · tap anything to swim to it</span>
      </p>

      {bottom && <div className="world-bottom">{bottom}</div>}

      {panel && drawer && (
        <aside className="world-drawer" aria-label={panel.label}>
          <div className="world-drawer-head">
            <h2 className="section-title">{panel.label}</h2>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setDrawer(false)}
            >
              Close
            </button>
          </div>
          {panel.content}
        </aside>
      )}

      {modal && <div className="world-modal">{modal}</div>}

      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
    </div>,
    document.body,
  )
}
