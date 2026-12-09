import { useEffect, useRef, useState } from 'react'
import { Link } from '@/app/components/Link'
import { ReefScene } from '@/app/components/ReefScene'
import { ReefWorldStage } from '@/app/components/ReefWorldStage'
import { useAsync } from '@/app/hooks/useAsync'
import { useClassReef } from '@/app/hooks/useClassReef'
import type { ClassAvatar } from '@/lib/avatars'
import { listClassAvatars } from '@/lib/avatarsApi'
import { webglAvailable } from '@/lib/capabilities'
import { removeReefItem, setReefGoal, setReefNameTags, setReefPaused } from '@/lib/classes'
import type { ReefGoal } from '@/lib/classes'
import { formatShortDate } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { nextUnlock, nextUnlockText, reefCatalogItem, reefWater } from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'

// A stable empty list: a new [] each render would restart the reef world while classmates load.
const NO_CLASSMATES: ClassAvatar[] = []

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
  goal = null,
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
  /** The class reef goal, if the teacher set one (students see progress; the teacher edits it). */
  goal?: ReefGoal | null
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
  const [classGoal, setClassGoal] = useState<ReefGoal | null>(goal?.stars ? goal : null)
  const [goalDraft, setGoalDraft] = useState<ReefGoal | null>(null)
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
  const next = nextUnlock(unlocked)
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

  const selectedCard = teacher && selected && (
    <div className="reef-selected" role="status">
      <p>
        <strong>{reefCatalogItem(selected.itemId)?.name}</strong>, level {selected.level}, added by{' '}
        {selected.addedBy ?? 'a student who left'}
        {selected.spent > 0 && ` (${selected.spent} coins)`}.
        {selected.cheers > 0 &&
          ` ${selected.cheers} ${selected.cheers === 1 ? 'cheer' : 'cheers'} from classmates.`}
      </p>
      <button
        type="button"
        className="button button--secondary button--small"
        onClick={() => void remove(selected)}
      >
        Remove{selected.spent > 0 ? ' and refund' : ''}
      </button>
    </div>
  )

  return (
    <section className="reef" aria-label={`${className}'s reef`} ref={section} data-tour="reef">
      {exploring && (
        <ReefWorldStage
          items={items}
          water={reefWater(items)}
          avatar={null}
          classmates={mates.data ?? NO_CLASSMATES}
          selectedId={selected?.id ?? null}
          label={`${className}'s reef world`}
          title={`${className}'s reef`}
          onExit={() => {
            setSelected(null)
            setExploring(false)
          }}
          mode="teacher"
          nameTags={nameTags}
          onItem={(id) => setSelected(items.find((i) => i.id === id) ?? null)}
          bottom={selectedCard}
        />
      )}
      <ReefScene
        items={items}
        water={reefWater(items)}
        label={`${className}'s reef with ${placed.length} ${placed.length === 1 ? 'thing' : 'things'} on it`}
        selectedId={selected?.id}
        onItemClick={teacher && !full ? setSelected : undefined}
      />
      <div className="reef-text">
        <p className="reef-title">
          {className}'s reef{' '}
          <span className="muted num">
            {placed.length} {placed.length === 1 ? 'thing' : 'things'}
          </span>
        </p>
        {teacher ? (
          <p className="muted">
            {placed.length === 0 &&
              'Students fill it: class stars unlock items, and they spend their own coins to add them. '}
            {nextUnlockText(unlocked, average)}
            {` The average counts the ${reef.data.active} ${reef.data.active === 1 ? 'student' : 'students'} who played or joined in the last two weeks.`}
          </p>
        ) : next ? (
          // Students see the next unlock as a bar toward its star average, not a sentence.
          <div className="reef-goal">
            <p>
              <strong>Next:</strong> {next.items.join(', ')}{' '}
              <span className="muted num" style={{ whiteSpace: 'nowrap' }}>
                {average} / {next.at} ★
              </span>
            </p>
            <span
              className="reef-goal-bar"
              role="img"
              aria-label={nextUnlockText(unlocked, average)}
            >
              <span style={{ width: `${Math.min(100, (average / next.at) * 100)}%` }} />
            </span>
          </div>
        ) : (
          <p className="muted">{nextUnlockText(unlocked, average)}</p>
        )}
        {classGoal?.stars && (
          <div className="reef-goal">
            <p>
              <strong>Class goal:</strong> {classGoal.stars} stars per student on average
              {classGoal.by && ` by ${formatShortDate(`${classGoal.by}T12:00:00`)}`}
              {classGoal.reward && ` for ${classGoal.reward}`}.{' '}
              {average >= classGoal.stars
                ? 'Reached!'
                : `Now ${average}, ${Math.round((classGoal.stars - average) * 10) / 10} to go.`}
            </p>
            <span className="reef-goal-bar" aria-hidden="true">
              <span style={{ width: `${Math.min(100, (average / classGoal.stars) * 100)}%` }} />
            </span>
          </div>
        )}
        {teacher && goalDraft && !full && (
          <form
            className="reef-goal-form"
            aria-label="Class reef goal"
            onSubmit={(e) => {
              e.preventDefault()
              const next = goalDraft
              void setReefGoal(classId, next).then(
                () => {
                  setClassGoal(next.stars ? next : null)
                  setGoalDraft(null)
                  setError(null)
                },
                (err: unknown) => setError(errorMessage(err)),
              )
            }}
          >
            <label>
              Average stars{' '}
              <input
                type="number"
                min={0.5}
                max={15}
                step={0.5}
                required
                value={goalDraft.stars ?? ''}
                onChange={(e) =>
                  setGoalDraft({
                    ...goalDraft,
                    stars: e.target.value ? Number(e.target.value) : null,
                  })
                }
              />
            </label>
            <label>
              By{' '}
              <input
                type="date"
                value={goalDraft.by ?? ''}
                onChange={(e) => setGoalDraft({ ...goalDraft, by: e.target.value || null })}
              />
            </label>
            <label>
              Reward{' '}
              <input
                maxLength={80}
                placeholder="e.g. Extra recess"
                value={goalDraft.reward ?? ''}
                onChange={(e) => setGoalDraft({ ...goalDraft, reward: e.target.value || null })}
              />
            </label>
            <button type="submit" className="button button--primary button--small">
              Save goal
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setGoalDraft(null)}
            >
              Cancel
            </button>
          </form>
        )}
        {!exploring && !full && selectedCard}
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
          {teacher && settings && !goalDraft && (
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => setGoalDraft(classGoal ?? { stars: null, reward: null, by: null })}
            >
              {classGoal ? 'Change the class goal' : 'Set a class goal'}
            </button>
          )}
          {teacher && settings && classGoal && !goalDraft && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() =>
                void setReefGoal(classId, { stars: null, reward: null, by: null }).then(
                  () => setClassGoal(null),
                  (err: unknown) => setError(errorMessage(err)),
                )
              }
            >
              Clear the goal
            </button>
          )}
          {teacher && webglAvailable() && (
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => {
                setSelected(null)
                setExploring(true)
              }}
            >
              Explore the reef world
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
