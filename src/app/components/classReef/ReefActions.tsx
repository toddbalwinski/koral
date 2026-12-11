import { Link } from '@/app/components/Link'
import type { ReefSettings } from '@/app/hooks/useReefSettings'
import { webglAvailable } from '@/lib/capabilities'

/** The reef's buttons: students' shop link; the teacher's switches, goal, world and full screen. */
export function ReefActions({
  classId,
  teacher,
  canShop,
  hasSettings,
  reef,
  full,
  onExplore,
  onFullscreen,
}: {
  classId: string
  teacher: boolean
  canShop: boolean
  /** The teacher's class page passed the reef switches. */
  hasSettings: boolean
  reef: ReefSettings
  full: boolean
  onExplore: () => void
  onFullscreen: () => void
}) {
  return (
    <div className="reef-actions">
      {!teacher && canShop && (
        <Link to={`/reef/${classId}`} className="button button--primary button--small">
          Add to the reef
        </Link>
      )}
      {teacher && hasSettings && (
        <>
          <button
            type="button"
            className="button button--secondary button--small"
            aria-pressed={reef.paused}
            onClick={reef.togglePaused}
          >
            {reef.paused ? 'Let students build again' : 'Pause building'}
          </button>
          <button
            type="button"
            className="button button--secondary button--small"
            aria-pressed={!reef.nameTags}
            onClick={reef.toggleNameTags}
          >
            {reef.nameTags ? 'Hide names on fish' : 'Show names on fish'}
          </button>
        </>
      )}
      {teacher && hasSettings && !reef.goalDraft && (
        <button
          type="button"
          className="button button--secondary button--small"
          onClick={reef.startGoal}
        >
          {reef.classGoal ? 'Change the class goal' : 'Set a class goal'}
        </button>
      )}
      {teacher && hasSettings && reef.classGoal && !reef.goalDraft && (
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={reef.clearGoal}
        >
          Clear the goal
        </button>
      )}
      {teacher && webglAvailable() && (
        <button
          type="button"
          className="button button--secondary button--small"
          onClick={onExplore}
        >
          Explore the reef world
        </button>
      )}
      {teacher && document.fullscreenEnabled && (
        // For showing the class on a projector. Esc (or the browser's own control) exits.
        <button
          type="button"
          className="button button--secondary button--small reef-fullscreen"
          onClick={onFullscreen}
        >
          {full ? 'Exit full screen' : 'Full screen'}
        </button>
      )}
    </div>
  )
}
