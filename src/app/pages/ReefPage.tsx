import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from '@/app/components/Link'
import { ReefItemIcon, ReefScene } from '@/app/components/ReefScene'
import { useAsync } from '@/app/hooks/useAsync'
import { useClassReef } from '@/app/hooks/useClassReef'
import { buyReefItem, moveReefItem, upgradeReefItem } from '@/lib/classes'
import { webglAvailable } from '@/lib/capabilities'
import { errorMessage } from '@/lib/errors'
import { myCoinBalance } from '@/lib/games'
import {
  REEF_CATALOG,
  REEF_HEIGHT,
  REEF_WIDTH,
  nextUnlockText,
  REEF_PER_STUDENT,
  REEF_THRESHOLDS,
  reefCatalogItem,
  reefWater,
  upgradeCost,
} from '@/lib/reef'
import type { ReefCatalogItem, ReefKind, ReefPlacement } from '@/lib/reef'

type Mode =
  | { kind: 'look' }
  | { kind: 'place'; item: ReefCatalogItem }
  | { kind: 'move'; item: ReefPlacement }

const GROUPS: { kind: ReefKind; title: string }[] = [
  { kind: 'creature', title: 'Creatures and plants' },
  { kind: 'decor', title: 'Decorations' },
  { kind: 'water', title: 'Water' },
]

// The world (and Phaser) loads only when someone asks to explore.
const ReefWorld = lazy(() =>
  import('@/app/components/ReefWorld').then((m) => ({ default: m.ReefWorld })),
)

function WorldView({
  items,
  water,
  label,
}: {
  items: ReefPlacement[]
  water: string
  label: string
}) {
  const data = useMemo(
    () => ({ items, water, avatar: null, classmates: [], lowDetail: false }),
    [items, water],
  )
  return (
    <Suspense fallback={<p className="muted">Loading the reef world…</p>}>
      <ReefWorld data={data} label={label} />
    </Suspense>
  )
}

/** Buildings need plots, which only the world scene can pick. */
const SHELF = REEF_CATALOG.filter((i) => !i.size)

/** A spot for "Pick a spot for me": anywhere above the sand's edge, away from the sides. */
const anySpot = () => ({
  x: 30 + Math.round(Math.random() * (REEF_WIDTH - 60)),
  y: 40 + Math.round(Math.random() * (REEF_HEIGHT - 70)),
})

/** The reef shop: a student spends their coins on their class's shared reef. */
export function ReefPage({ classId, className }: { classId: string; className: string }) {
  const reef = useClassReef(classId)
  const coins = useAsync(myCoinBalance, [])
  const [balance, setBalance] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>({ kind: 'look' })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [exploring, setExploring] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  if (reef.error) {
    return (
      <main className="column student-home">
        <p className="form-error" role="alert">
          Couldn't load the reef: {errorMessage(reef.error)}
        </p>
      </main>
    )
  }
  if (!reef.data) {
    return (
      <main className="column student-home">
        <p className="muted">Loading the reef…</p>
      </main>
    )
  }
  const { unlocked, average, items } = reef.data
  const coinsLeft = balance ?? coins.data ?? 0
  const placed = items.filter((i) => i.x !== null)
  const mine = placed.filter((i) => i.mine).length
  const full = mine >= REEF_PER_STUDENT // the server also holds the class-wide cap
  const water = reefWater(items)
  const selected = items.find((i) => i.id === selectedId) ?? null

  async function act(work: () => Promise<number | void>, message: string) {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      const left = await work()
      if (typeof left === 'number') setBalance(left)
      setDone(message)
      setMode({ kind: 'look' })
      reef.reload()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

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

  function buy(item: ReefCatalogItem) {
    setDone(null)
    setError(null)
    setSelectedId(null)
    if (item.kind === 'water') {
      void act(() => buyReefItem(classId, item.id), `The reef has ${item.name.toLowerCase()} now!`)
    } else {
      setMode({ kind: 'place', item })
    }
  }

  const placing = mode.kind !== 'look'
  const instruction =
    mode.kind === 'place'
      ? `Tap the reef where the ${mode.item.name.toLowerCase()} goes.`
      : mode.kind === 'move'
        ? `Tap the reef where the ${reefCatalogItem(mode.item.itemId)?.name.toLowerCase()} should go.`
        : null
  const selectedItem = selected && reefCatalogItem(selected.itemId)
  const nextCost = selected && selectedItem ? upgradeCost(selectedItem, selected.level) : null

  return (
    <main className="column student-home reef-page">
      <Link to="/" className="back-link">
        ← Home
      </Link>
      <header className="reef-page-head">
        <h1 className="greeting">{className}'s reef</h1>
        <p className="reef-page-coins">
          <span className="muted">Your coins</span>{' '}
          <strong className="num">{coinsLeft.toLocaleString()}</strong>
        </p>
      </header>
      <p className="muted">
        Everyone in your class builds this reef together. {nextUnlockText(unlocked, average)}
      </p>

      {webglAvailable() && (
        <button
          type="button"
          className="button button--secondary button--small"
          onClick={() => setExploring((e) => !e)}
        >
          {exploring ? 'Back to the reef picture' : 'Explore the reef world'}
        </button>
      )}

      {exploring ? (
        <div className="reef-stage reef-stage--world">
          <WorldView items={items} water={water} label={`${className}'s reef world`} />
        </div>
      ) : (
        <div className="reef-stage">
          <ReefScene
            items={items}
            water={water}
            label={`${className}'s reef with ${placed.length} things on it`}
            selectedId={placing ? null : selectedId}
            onItemClick={placing ? undefined : (item) => setSelectedId(item.id)}
            onSpotClick={placing ? putAt : undefined}
          />
        </div>
      )}

      <div className="reef-controls" aria-live="polite">
        {instruction && (
          <div className="reef-placing">
            <p className="reef-instruction">{instruction}</p>
            <button
              type="button"
              className="button button--secondary button--small"
              disabled={busy}
              onClick={() => putAt(anySpot())}
            >
              Pick a spot for me
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              disabled={busy}
              onClick={() => setMode({ kind: 'look' })}
            >
              Cancel
            </button>
          </div>
        )}
        {!placing && selected && selectedItem && (
          <div className="reef-selected">
            <p>
              <strong>{selectedItem.name}</strong>, level {selected.level}, added by{' '}
              {selected.mine ? 'you' : (selected.addedBy ?? 'a classmate')}.
            </p>
            {nextCost !== null && (
              <button
                type="button"
                className="button button--primary button--small"
                disabled={busy || coinsLeft < nextCost}
                onClick={() =>
                  void act(
                    () => upgradeReefItem(selected.id),
                    `The ${selectedItem.name.toLowerCase()} grew to level ${selected.level + 1}!`,
                  )
                }
              >
                Make it bigger · {nextCost} coins
              </button>
            )}
            {nextCost === null && selectedItem.kind !== 'water' && (
              <span className="muted">As big as it gets!</span>
            )}
            {selected.mine && selected.x !== null && (
              <button
                type="button"
                className="button button--secondary button--small"
                disabled={busy}
                onClick={() => setMode({ kind: 'move', item: selected })}
              >
                Move it
              </button>
            )}
          </div>
        )}
        {!placing && !selected && placed.length > 0 && (
          <p className="muted">Tap anything on the reef to make it bigger.</p>
        )}
        {done && (
          <p className="success" role="status">
            {done}
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <section className="reef-shop" aria-labelledby="reef-shop-title">
        <div className="panel-head">
          <h2 className="section-title" id="reef-shop-title">
            Reef shop
          </h2>
          <p className="muted num">
            You've added {mine} of {REEF_PER_STUDENT}
          </p>
        </div>
        {GROUPS.map((group) => (
          <div key={group.kind} className="reef-shop-group">
            <h3 className="reef-shop-group-title">{group.title}</h3>
            <ul className="reef-shop-grid">
              {SHELF.filter((i) => i.kind === group.kind).map((item) => {
                const locked = item.unlock > unlocked
                const inUse = item.kind === 'water' && water === item.id
                const short = item.price - coinsLeft
                const limited = item.kind !== 'water' && full
                const label = locked
                  ? `Class needs ${REEF_THRESHOLDS[item.unlock - 1]}★`
                  : inUse
                    ? 'In use'
                    : limited
                      ? 'Reef limit reached'
                      : short > 0
                        ? `Need ${short} more`
                        : 'Buy'
                return (
                  <li
                    key={item.id}
                    className={locked ? 'reef-shop-item reef-shop-item--locked' : 'reef-shop-item'}
                  >
                    <ReefItemIcon itemId={item.id} />
                    <span className="reef-shop-name">{item.name}</span>
                    <span className="reef-shop-price num">{item.price} coins</span>
                    <button
                      type="button"
                      className={
                        label === 'Buy'
                          ? 'button button--primary button--small'
                          : 'button button--secondary button--small'
                      }
                      disabled={busy || label !== 'Buy'}
                      aria-label={
                        label === 'Buy' ? `Buy ${item.name} for ${item.price} coins` : undefined
                      }
                      onClick={() => buy(item)}
                    >
                      {label}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        <p className="muted reef-shop-note">
          Stars your class earns unlock new things. Your coins are yours to spend; a teacher who
          removes something gives the coins back.
        </p>
      </section>
    </main>
  )
}
