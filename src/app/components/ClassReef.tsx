import { useRef, useState } from 'react'
import { ReefActions } from '@/app/components/classReef/ReefActions'
import { ReefGoalForm } from '@/app/components/classReef/ReefGoalForm'
import { ReefProgress } from '@/app/components/classReef/ReefProgress'
import { ReefSelectedCard } from '@/app/components/classReef/ReefSelectedCard'
import { ReefScene } from '@/app/components/ReefScene'
import { ReefWorldStage } from '@/app/components/ReefWorldStage'
import { useAsync } from '@/app/hooks/useAsync'
import { useClassReef } from '@/app/hooks/useClassReef'
import { useFullscreen } from '@/app/hooks/useFullscreen'
import { useReefSettings } from '@/app/hooks/useReefSettings'
import type { ClassAvatar } from '@/lib/avatars'
import { listClassAvatars } from '@/lib/avatarsApi'
import { removeReefItem } from '@/lib/classes'
import type { ReefGoal } from '@/lib/classes'
import { webglAvailable } from '@/lib/capabilities'
import { errorMessage } from '@/lib/errors'
import { outsidePicture, reefCatalogItem, reefWater } from '@/lib/reef'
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
  startExploring = false,
  onExploreEnd,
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
  /** Teachers: open the explorable world straight away (when this browser can show it). */
  startExploring?: boolean
  /** The explorable world was closed. */
  onExploreEnd?: () => void
}) {
  const reef = useClassReef(classId, refreshKey)
  const section = useRef<HTMLElement>(null)
  const [full, toggleFullscreen] = useFullscreen(section)
  const [selected, setSelected] = useState<ReefPlacement | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Teachers can open the explorable world here (a free camera, the class tour, full screen).
  const [exploring, setExploring] = useState(() => startExploring && webglAvailable())
  const reefSettings = useReefSettings(classId, settings, goal, setError)
  const { goalDraft } = reefSettings
  const mates = useAsync(
    () => (exploring ? listClassAvatars(classId) : Promise.resolve([])),
    [classId, exploring],
  )
  if (!reef.data) return null
  const { unlocked, average, items } = reef.data
  const placed = items.filter((i) => i.x !== null)
  const teacher = audience === 'teacher'
  const elsewhere = outsidePicture(items)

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
    <ReefSelectedCard item={selected} onRemove={() => void remove(selected)} />
  )

  return (
    <section
      className={teacher ? 'reef reef--wide' : 'reef'}
      aria-label={`${className}'s reef`}
      ref={section}
    >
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
            onExploreEnd?.()
          }}
          mode="teacher"
          nameTags={reefSettings.nameTags}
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
        <ReefProgress
          teacher={teacher}
          placedCount={placed.length}
          unlocked={unlocked}
          average={average}
          active={reef.data.active}
          classGoal={reefSettings.classGoal}
        />
        {teacher && goalDraft && !full && (
          <ReefGoalForm
            goalDraft={goalDraft}
            onDraft={reefSettings.setGoalDraft}
            onSave={reefSettings.saveGoal}
            onCancel={() => reefSettings.setGoalDraft(null)}
          />
        )}
        {!exploring && !full && selectedCard}
        {teacher && !selected && placed.length > 0 && !full && (
          <p className="muted reef-hint">
            Select anything on the reef to see who added it.
            {elsewhere > 0 &&
              ` This is the middle of the reef: explore it to see ${elsewhere} more.`}
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <ReefActions
          classId={classId}
          teacher={teacher}
          canShop={canShop}
          hasSettings={settings !== undefined}
          reef={reefSettings}
          full={full}
          onExplore={() => {
            setSelected(null)
            setExploring(true)
          }}
          onFullscreen={toggleFullscreen}
        />
      </div>
    </section>
  )
}
