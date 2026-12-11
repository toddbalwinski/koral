import { CoinsPanel } from '@/app/components/student/CoinsPanel'
import { JoinClassForm } from '@/app/components/student/JoinClassForm'

/** The home's side column: coins and shop, joining a class, and replaying the tour. */
export function HomeSide({
  firstVisit,
  balance,
  onOpenShop,
  onJoined,
  onTour,
}: {
  firstVisit: boolean
  /** Null when rewards are off (or coins haven't loaded). */
  balance: number | null
  onOpenShop: () => void
  onJoined: (className: string, classId: string) => void
  /** Null before the student has a class. */
  onTour: (() => void) | null
}) {
  return (
    <aside
      className={firstVisit ? 'student-side student-side--first' : 'student-side'}
      aria-label="Coins and classes"
    >
      {balance !== null && <CoinsPanel balance={balance} onOpenShop={onOpenShop} />}
      <JoinClassForm first={firstVisit} onJoined={onJoined} />
      {onTour && (
        <button
          type="button"
          className="button button--ghost button--small tour-again"
          onClick={onTour}
        >
          Take the tour
        </button>
      )}
    </aside>
  )
}
