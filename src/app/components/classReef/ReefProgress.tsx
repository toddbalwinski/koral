import type { ReefGoal } from '@/lib/classes'
import { formatShortDate } from '@/lib/dates'
import { goalProgressText, nextUnlock, nextUnlockText, starPercent } from '@/lib/reef'

/**
 * Where the class stands: for the teacher the next unlock in words; for students a bar toward
 * it. Then the class goal's progress, if there is one.
 */
export function ReefProgress({
  teacher,
  placedCount,
  unlocked,
  average,
  active,
  classGoal,
}: {
  teacher: boolean
  placedCount: number
  unlocked: number
  average: number
  /** Students counted in the average. */
  active: number
  classGoal: ReefGoal | null
}) {
  const next = nextUnlock(unlocked)
  return (
    <>
      {teacher ? (
        <p className="muted">
          {placedCount === 0 &&
            'Students fill it: class stars unlock items, and they spend their own coins to add them. '}
          {nextUnlockText(unlocked, average)}
          {` The average counts the ${active} ${active === 1 ? 'student' : 'students'} who played or joined in the last two weeks.`}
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
          <span className="reef-goal-bar" role="img" aria-label={nextUnlockText(unlocked, average)}>
            <span style={{ width: `${starPercent(average, next.at)}%` }} />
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
            {goalProgressText(average, classGoal.stars, classGoal.by)}
          </p>
          <span className="reef-goal-bar" aria-hidden="true">
            <span style={{ width: `${starPercent(average, classGoal.stars)}%` }} />
          </span>
        </div>
      )}
    </>
  )
}
