import { useEffect, useRef, useState } from 'react'
import { Link } from '@/app/components/Link'
import { ReefScene } from '@/app/components/ReefScene'
import { ReefWorldStage } from '@/app/components/ReefWorldStage'
import { useAsync } from '@/app/hooks/useAsync'
import { useClassReef } from '@/app/hooks/useClassReef'
import { listClassAvatars } from '@/lib/avatarsApi'
import { webglAvailable } from '@/lib/capabilities'
import { removeReefItem, setReefNameTags, setReefPaused } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { nextUnlockText, reefCatalogItem, reefWater } from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'

/**
 * The reef panel for a class page. Students see it and, with rewards on, a link to the reef shop.
 * The teacher can show it full screen and remove anything (which refunds whoever paid for it).
 */
export function ClassReef({
  classId,
  className,
  audience,
  canShop = false,
  refreshKey = 0,
  settings,
}: {
  classId: string
  className: string
  audience: 'student' | 'teacher'
  /** Students: rewards are on, so coins can be spent on the reef. */
  canShop?: boolean
  /** Change it (e.g. the number of plays) to reload the reef after new stars. */
  refreshKey?: number
  /** Teachers: the class's reef switches (pause building, name tags over fish). */
  settings?: { paused: boolean; nameTags: boolean }
}) {
  const reef = useClassReef(classId, refreshKey)
  const section = useRef<HTMLElement>(null)
  const [full, setFull] = useState(false)
  const [selected, setSelected] = useState<ReefPlacement | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Teachers can open the explorable world here (a free camera, the class tour, full screen).
  const [exploring, setExploring] = useState(false)
  const [paused, setPaused] = useState(settings?.paused ?? false)
  const [nameTags, setNameTags] = useState(settings?.nameTags ?? true)
  const mates = useAsync(
    () => (exploring ? listClassAvatars(classId) : Promise.resolve([])),
    [classId, exploring],
  )
  useEffect(() => {
    const update = () => setFull(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  if (!reef.data) return null
  const { unlocked, average, items } = reef.data
  const placed = items.filter((i) => i.x !== null)
  const teacher = audience === 'teacher'

  /** Flips a reef switch, showing the new state at once and undoing it if saving fails. */
  async function flip(
    save: (on: boolean) => Promise<void>,
    set: (on: boolean) => void,
    on: boolean,
  ) {
    set(on)
    try {
      await save(on)
      setError(null)
    } catch (err) {
      set(!on)
      setError(errorMessage(err))
    }
  }

  async function remove(item: ReefPlacement) {
    const name = reefCatalogItem(item.itemId)?.name ?? 'this'
    const refund = item.spent > 0 ? ` and give back ${item.spent} coins` : ''
    if (!window.confirm(`Remove the ${name.toLowerCase()} from the reef${refund}?`)) return
    try {
      await removeReefItem(item.id)
      setSelected(null)
      setError(null)
      reef.reload()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <section
      className={exploring ? 'reef reef--world' : 'reef'}
      aria-label={`${className}'s reef`}
      ref={section}
    >
      {exploring ? (
        <div className="reef-world-panel">
          <ReefWorldStage
            items={items}
            water={reefWater(items)}
            avatar={null}
            classmates={mates.data ?? []}
            selectedId={selected?.id ?? null}
            label={`${className}'s reef world`}
            mode="teacher"
            nameTags={nameTags}
            onItem={(id) => setSelected(items.find((i) => i.id === id) ?? null)}
          />
        </div>
      ) : (
        <ReefScene
          items={items}
          water={reefWater(items)}
          label={`${className}'s reef with ${placed.length} ${placed.length === 1 ? 'thing' : 'things'} on it`}
          selectedId={selected?.id}
          onItemClick={teacher && !full ? setSelected : undefined}
        />
      )}
      <div className="reef-text">
        <p className="reef-title">
          {className}'s reef{' '}
          <span className="muted num">
            {placed.length} {placed.length === 1 ? 'thing' : 'things'}
          </span>
        </p>
        <p className="muted">
          {placed.length === 0 &&
            (teacher
              ? 'Students fill it: class stars unlock items, and they spend their own coins to add them. '
              : 'Your class builds it together: stars unlock things, coins add them. ')}
          {nextUnlockText(unlocked, average)}
          {teacher &&
            ` The average counts the ${reef.data.active} ${reef.data.active === 1 ? 'student' : 'students'} who played or joined in the last two weeks.`}
        </p>
        {teacher && selected && !full && (
          <div className="reef-selected" role="status">
            <p>
              <strong>{reefCatalogItem(selected.itemId)?.name}</strong>, level {selected.level},
              added by {selected.addedBy ?? 'a student who left'}
              {selected.spent > 0 && ` (${selected.spent} coins)`}.
            </p>
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => void remove(selected)}
            >
              Remove{selected.spent > 0 ? ' and refund' : ''}
            </button>
          </div>
        )}
        {teacher && !selected && placed.length > 0 && !full && (
          <p className="muted reef-hint">Select anything on the reef to see who added it.</p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="reef-actions">
          {!teacher && canShop && (
            <Link to={`/reef/${classId}`} className="button button--primary button--small">
              Add to the reef
            </Link>
          )}
          {teacher && settings && (
            <>
              <button
                type="button"
                className="button button--secondary button--small"
                aria-pressed={paused}
                onClick={() => void flip((on) => setReefPaused(classId, on), setPaused, !paused)}
              >
                {paused ? 'Let students build again' : 'Pause building'}
              </button>
              <button
                type="button"
                className="button button--secondary button--small"
                aria-pressed={!nameTags}
                onClick={() =>
                  void flip((on) => setReefNameTags(classId, on), setNameTags, !nameTags)
                }
              >
                {nameTags ? 'Hide names on fish' : 'Show names on fish'}
              </button>
            </>
          )}
          {teacher && webglAvailable() && (
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => {
                setSelected(null)
                setExploring((e) => !e)
              }}
            >
              {exploring ? 'Back to the reef picture' : 'Explore the reef world'}
            </button>
          )}
          {teacher && document.fullscreenEnabled && (
            // For showing the class on a projector. Esc (or the browser's own control) exits.
            <button
              type="button"
              className="button button--secondary button--small reef-fullscreen"
              onClick={() =>
                full ? void document.exitFullscreen() : void section.current?.requestFullscreen()
              }
            >
              {full ? 'Exit full screen' : 'Full screen'}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
