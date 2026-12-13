import { useEffect, useState } from 'react'
import { ReefControls } from '@/app/components/reef/ReefControls'
import { ReefExplorer } from '@/app/components/reef/ReefExplorer'
import { ReefPictureView } from '@/app/components/reef/ReefPictureView'
import { StarterOffer } from '@/app/components/reef/StarterOffer'
import { ReefBuildList } from '@/app/components/ReefBuildList'
import { ReefShop } from '@/app/components/ReefShop'
import { useAsync } from '@/app/hooks/useAsync'
import { useClassReef } from '@/app/hooks/useClassReef'
import { useMyFish } from '@/app/hooks/useMyFish'
import { useReefActions } from '@/app/hooks/useReefActions'
import { freePlotsFor } from '@/games/reef-world/plots'
import { getReefSeen, hasReefStarter, touchReefSeen } from '@/lib/classes'
import { reportError } from '@/lib/errorReporting'
import { errorMessage } from '@/lib/errors'
import { myCoinBalance } from '@/lib/games'
import { nextUnlockText, REEF_CATALOG, REEF_PER_STUDENT, reefWater } from '@/lib/reef'
import { newSince } from '@/lib/reefFeed'
import { placingInstruction, plotChoice } from '@/lib/reefPlacing'

/** The picture can't show plots, so buildings are only in the shop while exploring the world. */
const SHELF = REEF_CATALOG.filter((i) => !i.size)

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
  const [exploring, setExploring] = useState(false)
  const [chosenPlot, setChosenPlot] = useState('')
  const [starterRev, setStarterRev] = useState(0)
  const starter = useAsync(() => hasReefStarter(classId), [classId, starterRev])
  // "New since your last visit": read when they last looked, then mark this visit.
  const seen = useAsync(() => getReefSeen(classId), [classId])
  const seenLoaded = seen.data !== undefined
  useEffect(() => {
    if (seenLoaded) touchReefSeen(classId).catch(reportError)
  }, [seenLoaded, classId])
  const items = reef.data?.items ?? []
  const actions = useReefActions({
    classId,
    items,
    paused,
    onChanged: () => reef.reload(),
    onStarterClaimed: () => setStarterRev((r) => r + 1),
  })
  const fish = useMyFish(classId, actions.setError)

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
  const { unlocked, average } = reef.data
  const coinsLeft = actions.balance ?? coins.data ?? 0
  const mine = items.filter((i) => i.x !== null && i.mine).length
  const full = mine >= REEF_PER_STUDENT // the server also holds the class-wide cap
  const water = reefWater(items)
  const { placeItem, selectedId, busy } = actions
  const placing = actions.mode.kind !== 'look'
  const fresh = newSince(items, seen.data ?? null)
  const freePlots = placeItem?.size != null ? freePlotsFor(placeItem, items) : []
  const instruction = placingInstruction({
    item: placeItem,
    freePlots: freePlots.length,
    exploring,
    moving: actions.mode.kind === 'move',
  })

  const controls = (
    <ReefControls
      actions={actions}
      items={items}
      instruction={instruction}
      freePlots={freePlots}
      plotChoice={plotChoice(freePlots, chosenPlot)}
      onChoosePlot={setChosenPlot}
      coinsLeft={coinsLeft}
      paused={paused}
      exploring={exploring}
    />
  )

  const shop = (
    <ReefShop
      items={exploring ? REEF_CATALOG : SHELF}
      unlocked={unlocked}
      water={water}
      coins={coinsLeft}
      mine={mine}
      full={full}
      paused={paused}
      busy={busy}
      onBuy={actions.buy}
    />
  )

  const starterOffer = starter.data === false && !placing && !paused && (
    <StarterOffer busy={busy} onPick={(item) => actions.startPlacing({ kind: 'starter', item })} />
  )

  if (exploring && fish.avatar.data !== undefined) {
    return (
      <ReefExplorer
        className={className}
        avatar={fish.avatar.data}
        fish={fish}
        items={items}
        water={water}
        coinsLeft={coinsLeft}
        actions={actions}
        nameTags={nameTags}
        fresh={fresh}
        buildPanel={
          paused ? null : (
            <>
              {starterOffer}
              {shop}
              <ReefBuildList
                items={items}
                selectedId={selectedId}
                onSelect={actions.setSelectedId}
              />
            </>
          )
        }
        controls={controls}
        onExit={() => setExploring(false)}
      />
    )
  }

  return (
    <ReefPictureView
      classId={classId}
      className={className}
      intro={nextUnlockText(unlocked, average)}
      items={items}
      water={water}
      coinsLeft={coinsLeft}
      actions={actions}
      paused={paused}
      fresh={fresh}
      starterOffer={starterOffer}
      shop={shop}
      controls={controls}
      onExplore={() => setExploring(true)}
    />
  )
}
