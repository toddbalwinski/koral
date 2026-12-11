import type { ReactNode } from 'react'
import { Avatar } from '@/app/components/GameCover'
import { Link } from '@/app/components/Link'
import { closeMenu } from '@/app/hooks/useMenuDismiss'
import { supportsSummary } from '@/lib/classes'
import type { ClassStudent } from '@/lib/classes'
import type { FinishedPlay } from '@/lib/games'
import { averagePercent } from '@/lib/results'

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

type RosterRowProps = {
  classId: string
  student: ClassStudent
  /** This student's plays. */
  plays: readonly FinishedPlay[]
  supportsOpen: boolean
  onToggleSupports: () => void
  onRename: () => void
  onToggleNameFlag: () => void
  onRemove: () => void
  onDeleteData: () => void
}

/** One student in the roster: name and pills, joined, plays, average, supports, More menu. */
export function RosterRow({
  classId,
  student,
  plays,
  supportsOpen,
  onToggleSupports,
  onRename,
  onToggleNameFlag,
  onRemove,
  onDeleteData,
}: RosterRowProps) {
  const average = averagePercent(plays)
  const summary = supportsSummary(student.supports)
  return (
    <tr>
      <td>
        <Link to={`/classes/${classId}/students/${student.studentId}`} className="person">
          <Avatar id={student.studentId} name={student.displayName} />
          {student.displayName}
        </Link>
        <NamePill student={student} />
      </td>
      <td className="muted">{dateFormat.format(new Date(student.joinedAt))}</td>
      <td className="num">{plays.length}</td>
      <td className="num">{average === null ? <span className="dash">—</span> : `${average}%`}</td>
      <td>
        {summary ?? <span className="dash">—</span>}{' '}
        <button
          type="button"
          className="button button--ghost button--small"
          aria-expanded={supportsOpen}
          aria-label={`Change supports for ${student.displayName}`}
          onClick={onToggleSupports}
        >
          {summary ? 'Change' : 'Add'}
        </button>
      </td>
      <td className="table-actions">
        <details className="menu">
          <summary className="button button--ghost button--small">
            More<span className="visually-hidden"> for {student.displayName}</span>
          </summary>
          <div className="menu-list">
            <MenuButton onPick={onRename}>Change name</MenuButton>
            <MenuButton onPick={onToggleNameFlag}>
              {student.nameFlagged ? 'Unflag name' : 'Flag name'}
            </MenuButton>
            <MenuButton onPick={onRemove}>Remove from class</MenuButton>
            <MenuButton onPick={onDeleteData} className="menu-danger">
              Delete their data
            </MenuButton>
          </div>
        </details>
      </td>
    </tr>
  )
}

function NamePill({ student }: { student: ClassStudent }) {
  if (student.nameFlagged) {
    return (
      <span className="pill pill--warning" title="Hidden from classmates">
        Name flagged
      </span>
    )
  }
  if (student.nameLocked) {
    return (
      <span className="pill" title="The student can't change it">
        Name set by you
      </span>
    )
  }
  return null
}

/** A menu item that closes the menu before acting. */
function MenuButton({
  onPick,
  className,
  children,
}: {
  onPick: () => void
  className?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={(e) => {
        closeMenu(e)
        onPick()
      }}
    >
      {children}
    </button>
  )
}
