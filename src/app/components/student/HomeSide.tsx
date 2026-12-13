import { CoinsPanel } from '@/app/components/student/CoinsPanel'
import { JoinClassForm } from '@/app/components/student/JoinClassForm'

/** The home's side column: coins and shop, and joining a class. */
export function HomeSide({
  firstVisit,
  balance,
  onOpenShop,
  onJoined,
}: {
  firstVisit: boolean
  /** Null when rewards are off (or coins haven't loaded). */
  balance: number | null
  onOpenShop: () => void
  onJoined: (className: string, classId: string) => void
}) {
  return (
    <aside
      className={firstVisit ? 'student-side student-side--first' : 'student-side'}
      aria-label="Coins and classes"
    >
      {balance !== null && <CoinsPanel balance={balance} onOpenShop={onOpenShop} />}
      <JoinClassForm first={firstVisit} onJoined={onJoined} />
    </aside>
  )
}
