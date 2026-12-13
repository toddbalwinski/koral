import type { ReactNode } from 'react'
import { Link } from '@/app/components/Link'
import { FreshList } from '@/app/components/reef/FreshList'
import { ReefScene } from '@/app/components/ReefScene'
import type { ReefActions } from '@/app/hooks/useReefActions'
import { webglAvailable } from '@/lib/capabilities'
import { outsidePicture } from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'

/** The reef page without the world: the picture, its controls, what is new, starter and shop. */
export function ReefPictureView({
  classId,
  className,
  intro,
  items,
  water,
  coinsLeft,
  actions,
  paused,
  fresh,
  starterOffer,
  shop,
  controls,
  onExplore,
}: {
  classId: string
  className: string
  /** What the class unlocks next. */
  intro: string
  items: ReefPlacement[]
  water: string
  coinsLeft: number
  actions: ReefActions
  paused: boolean
  fresh: readonly ReefPlacement[]
  starterOffer: ReactNode
  shop: ReactNode
  controls: ReactNode
  onExplore: () => void
}) {
  const placing = actions.mode.kind !== 'look'
  const placed = items.filter((i) => i.x !== null)
  const elsewhere = outsidePicture(items)
  return (
    <main className="column student-home reef-page">
      <Link to={`/classes/${classId}`} className="back-link">
        ← {className}
      </Link>
      <header className="reef-page-head">
        <h1 className="greeting">{className}'s reef</h1>
        <p className="reef-page-coins">
          <span className="muted">Your coins</span>{' '}
          <strong className="num">{coinsLeft.toLocaleString()}</strong>
        </p>
      </header>
      <p className="muted">Everyone in your class builds this reef together. {intro}</p>

      {paused && (
        <p className="reef-paused" role="status">
          Your teacher has paused the reef for now. You can look around, but nothing can be built or
          moved until they turn it back on.
        </p>
      )}

      {/* Wide screens: the reef and its controls, with what is new and the free starter beside it. */}
      <div className="reef-layout">
        <div className="reef-main">
          {webglAvailable() && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={onExplore}
            >
              Explore the reef world
            </button>
          )}
          <div className="reef-stage">
            <ReefScene
              items={items}
              water={water}
              label={`${className}'s reef with ${placed.length} things on it`}
              selectedId={placing ? null : actions.selectedId}
              onItemClick={placing ? undefined : (item) => actions.setSelectedId(item.id)}
              onSpotClick={placing ? actions.putAt : undefined}
            />
          </div>
          {elsewhere > 0 && (
            <p className="muted">
              This is the middle of the reef. {elsewhere} more{' '}
              {elsewhere === 1 ? 'thing is' : 'things are'} around the reef world.
            </p>
          )}
          {controls}
        </div>
        <aside className="reef-side" aria-label="On your reef">
          {fresh.length > 0 && (
            <section className="reef-feed" aria-labelledby="reef-feed-title">
              <h2 className="section-title" id="reef-feed-title">
                New since your last visit
              </h2>
              <FreshList fresh={fresh} />
            </section>
          )}
          {starterOffer}
        </aside>
      </div>

      {shop}
    </main>
  )
}
