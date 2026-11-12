import { useEffect, useMemo, useState } from 'react'
import { AvatarEditor } from '@/app/components/AvatarEditor'
import { Link } from '@/app/components/Link'
import { ReefBuildList } from '@/app/components/ReefBuildList'
import { ReefWorldStage } from '@/app/components/ReefWorldStage'
import { ReefItemIcon, ReefScene } from '@/app/components/ReefScene'
import { useAsync } from '@/app/hooks/useAsync'
import { useClassReef } from '@/app/hooks/useClassReef'
import { useSession } from '@/app/hooks/useSession'
import { randomAvatar } from '@/lib/avatars'
import { getMyAvatar, listClassAvatars, saveMyAvatar } from '@/lib/avatarsApi'
import {
  buyReefItem,
  cheerReefItem,
  claimReefStarter,
  getReefSeen,
  hasReefStarter,
  moveReefItem,
  touchReefSeen,
  upgradeReefItem,
} from '@/lib/classes'
import { reportError } from '@/lib/errorReporting'
import { feedLine, newSince } from '@/lib/reefFeed'
import { webglAvailable } from '@/lib/capabilities'
import { errorMessage } from '@/lib/errors'
import { myCoinBalance } from '@/lib/games'
import {
  REEF_CATALOG,
  REEF_HEIGHT,
  REEF_WIDTH,
  nextUnlockText,
  pictureToWorld,
  REEF_PER_STUDENT,
  STARTER_ITEMS,
  REEF_THRESHOLDS,
  reefCatalogItem,
  reefWater,
  upgradeCost,
} from '@/lib/reef'
import { canPlaceDecor, freePlotsFor, ownerLabel, plotLabel } from '@/games/reef-world/plots'
import type { ReefCatalogItem, ReefKind, ReefPlacement } from '@/lib/reef'

type Mode =
  | { kind: 'look' }
  | { kind: 'place'; item: ReefCatalogItem }
  | { kind: 'move'; item: ReefPlacement }
  /** The free starter building, put on a plot without coins. */
  | { kind: 'starter'; item: ReefCatalogItem }

const GROUPS: { kind: ReefKind; title: string }[] = [
  { kind: 'creature', title: 'Creatures and plants' },
  { kind: 'decor', title: 'Decorations' },
  { kind: 'water', title: 'Water' },
]

/** The picture can't show plots, so buildings are only in the shop while exploring the world. */
const SHELF = REEF_CATALOG.filter((i) => !i.size)

/** A spot for "Pick a spot for me": anywhere above the sand's edge, away from the sides. */
const anySpot = () =>
  pictureToWorld(
    30 + Math.round(Math.random() * (REEF_WIDTH - 60)),
    40 + Math.round(Math.random() * (REEF_HEIGHT - 70)),
  )

/** The reef shop: a student spends their coins on their class's shared reef. */
export function ReefPage({
  classId,
  className,
  paused = false,
  nameTags = true,
}: {
  classId: string
  className: string
  /** The teacher has paused the reef: look, but don't build. */
  paused?: boolean
  /** Show classmates' names over their fish. */
  nameTags?: boolean
}) {
  const reef = useClassReef(classId)
  const coins = useAsync(myCoinBalance, [])
  const [balance, setBalance] = useState<number | null>(null)
  const [mode, setMode] = useState<Mode>({ kind: 'look' })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [exploring, setExploring] = useState(false)
  const session = useSession()
  const [avatarRev, setAvatarRev] = useState(0)
  const avatar = useAsync(getMyAvatar, [avatarRev])
  const mates = useAsync(() => listClassAvatars(classId), [classId, avatarRev])
  const [editing, setEditing] = useState(false)
  const [savingFish, setSavingFish] = useState(false)
  const firstLook = useMemo(() => randomAvatar(), [])
  const myId = session?.user.id
  const classmates = useMemo(
    () => (mates.data ?? []).filter((m) => m.studentId !== myId),
    [mates.data, myId],
  )
  const [chosenPlot, setChosenPlot] = useState('')
  const [starterRev, setStarterRev] = useState(0)
  const starter = useAsync(() => hasReefStarter(classId), [classId, starterRev])
  // "New since your last visit": read when they last looked, then mark this visit.
  const seen = useAsync(() => getReefSeen(classId), [classId])
  const seenLoaded = seen.data !== undefined
  useEffect(() => {
    if (seenLoaded) touchReefSeen(classId).catch(reportError)
  }, [seenLoaded, classId])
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

  /** Buys or moves a building onto a plot. */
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
        setStarterRev((r) => r + 1)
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

  function buy(item: ReefCatalogItem) {
    if (paused) return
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
  const fresh = newSince(items, seen.data ?? null)
  const placeItem =
    mode.kind === 'place' || mode.kind === 'starter'
      ? mode.item
      : mode.kind === 'move'
        ? (reefCatalogItem(mode.item.itemId) ?? null)
        : null
  const needsPlot = placeItem?.size != null
  const freePlots = placeItem && needsPlot ? freePlotsFor(placeItem, items) : []
  const plotChoice = freePlots.some((p) => p.id === chosenPlot)
    ? chosenPlot
    : (freePlots[0]?.id ?? '')
  const thing = placeItem?.name.toLowerCase()
  const instruction = !placeItem
    ? null
    : needsPlot
      ? freePlots.length === 0
        ? `Every ${placeItem.size} plot is taken, so the ${thing} has nowhere to go yet.`
        : exploring
          ? `Tap a glowing plot for the ${thing}, or choose one below.`
          : `Choose a plot for the ${thing} below. Explore the reef world to see where it goes.`
      : exploring
        ? `Tap the sea where the ${thing} ${mode.kind === 'move' ? 'should go' : 'goes'}.`
        : `Tap the reef where the ${thing} ${mode.kind === 'move' ? 'should go' : 'goes'}.`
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

      {paused && (
        <p className="reef-paused" role="status">
          Your teacher has paused the reef for now. You can look around, but nothing can be built or
          moved until they turn it back on.
        </p>
      )}

      {fresh.length > 0 && (
        <section className="reef-feed" aria-labelledby="reef-feed-title">
          <h2 className="section-title" id="reef-feed-title">
            New since your last visit
          </h2>
          <ul>
            {fresh.slice(0, 6).map((p) => (
              <li key={p.id}>{feedLine(p)}</li>
            ))}
          </ul>
          {fresh.length > 6 && <p className="muted">…and {fresh.length - 6} more.</p>}
        </section>
      )}

      {webglAvailable() && (
        <button
          type="button"
          className="button button--secondary button--small"
          onClick={() => setExploring((e) => !e)}
        >
          {exploring ? 'Back to the reef picture' : 'Explore the reef world'}
        </button>
      )}

      {exploring && (editing || avatar.data === null) && (
        <section className="avatar-panel" aria-label="Make your fish">
          <h2>{avatar.data === null ? 'Make your fish!' : 'Change your fish'}</h2>
          <AvatarEditor
            key={avatar.data ? 'mine' : 'new'}
            value={avatar.data ?? firstLook}
            busy={savingFish}
            onSave={(a) => {
              setSavingFish(true)
              saveMyAvatar(a)
                .then(() => {
                  setEditing(false)
                  setAvatarRev((r) => r + 1)
                })
                .catch((err: unknown) => setError(errorMessage(err)))
                .finally(() => setSavingFish(false))
            }}
          />
        </section>
      )}
      {exploring && avatar.data && !editing && (
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => setEditing(true)}
        >
          Change my fish
        </button>
      )}

      {exploring ? (
        <div className="reef-stage reef-stage--world">
          {avatar.data !== undefined && (
            <ReefWorldStage
              items={items}
              water={water}
              avatar={avatar.data}
              classmates={classmates}
              placeItem={placeItem}
              selectedId={placing ? null : selectedId}
              label={`${className}'s reef world`}
              onItem={(id) => !placing && setSelectedId(id)}
              onPlot={putOnPlot}
              onSpot={tapSea}
              nameTags={nameTags}
            />
          )}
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

      {starter.data === false && !placing && !paused && (
        <section className="reef-starter" aria-labelledby="reef-starter-title">
          <h2 className="section-title" id="reef-starter-title">
            Your free starter
          </h2>
          <p className="muted">Pick one to put on the reef. It's free, once per class.</p>
          <div className="reef-starter-choices">
            {STARTER_ITEMS.map((id) => {
              const item = reefCatalogItem(id)!
              return (
                <button
                  key={id}
                  type="button"
                  className="button button--secondary button--small"
                  disabled={busy}
                  onClick={() => {
                    setDone(null)
                    setError(null)
                    setSelectedId(null)
                    setMode({ kind: 'starter', item })
                  }}
                >
                  {item.name}
                </button>
              )
            })}
          </div>
        </section>
      )}

      <div className="reef-controls" aria-live="polite">
        {instruction && (
          <div className="reef-placing">
            <p className="reef-instruction">{instruction}</p>
            {needsPlot ? (
              freePlots.length > 0 && (
                <>
                  <label className="reef-plot-choice">
                    <span className="muted">Plot</span>
                    <select
                      value={plotChoice}
                      onChange={(e) => setChosenPlot(e.target.value)}
                      disabled={busy}
                    >
                      {freePlots.map((p) => (
                        <option key={p.id} value={p.id}>
                          {plotLabel(p)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="button button--primary button--small"
                    disabled={busy}
                    onClick={() => putOnPlot(plotChoice)}
                  >
                    Place it here
                  </button>
                  <button
                    type="button"
                    className="button button--secondary button--small"
                    disabled={busy}
                    onClick={() =>
                      putOnPlot(freePlots[Math.floor(Math.random() * freePlots.length)].id)
                    }
                  >
                    Pick a plot for me
                  </button>
                </>
              )
            ) : (
              <button
                type="button"
                className="button button--secondary button--small"
                disabled={busy}
                onClick={() => putAt(anySpot())}
              >
                Pick a spot for me
              </button>
            )}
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
              {ownerLabel(selected)}.
              {selected.cheers > 0 &&
                ` ${selected.cheers} ${selected.cheers === 1 ? 'cheer' : 'cheers'}.`}
            </p>
            {!selected.mine && selected.x !== null && (
              <button
                type="button"
                className="button button--secondary button--small"
                disabled={busy || selected.cheeredToday}
                onClick={() =>
                  void act(
                    () => cheerReefItem(selected.id).then(() => undefined),
                    `You cheered the ${selectedItem.name.toLowerCase()}!`,
                  )
                }
              >
                <span aria-hidden="true">👏</span>{' '}
                {selected.cheeredToday ? 'Cheered today' : 'Cheer'}
              </button>
            )}
            {nextCost !== null && (
              <button
                type="button"
                className="button button--primary button--small"
                disabled={busy || paused || coinsLeft < nextCost}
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
            {selectedItem.id === 'arcade' && (
              <Link to="/" className="button button--secondary button--small">
                Play your class's games
              </Link>
            )}
            {selectedItem.id === 'library' && (
              <Link to="/progress" className="button button--secondary button--small">
                Practice with flashcards
              </Link>
            )}
            {nextCost === null && selectedItem.kind !== 'water' && (
              <span className="muted">As big as it gets!</span>
            )}
            {selected.mine && selected.x !== null && (
              <button
                type="button"
                className="button button--secondary button--small"
                disabled={busy || paused}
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

      {exploring && (
        <ReefBuildList items={items} selectedId={selectedId} onSelect={setSelectedId} />
      )}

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
              {(exploring ? REEF_CATALOG : SHELF)
                .filter((i) => i.kind === group.kind)
                .map((item) => {
                  const locked = item.unlock > unlocked
                  const inUse = item.kind === 'water' && water === item.id
                  const short = item.price - coinsLeft
                  const limited = item.kind !== 'water' && full
                  const label = paused
                    ? 'Paused'
                    : locked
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
                      className={
                        locked ? 'reef-shop-item reef-shop-item--locked' : 'reef-shop-item'
                      }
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
