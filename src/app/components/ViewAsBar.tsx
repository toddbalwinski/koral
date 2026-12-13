import { stopViewAs } from '@/lib/viewAs'
import type { ViewAs } from '@/lib/viewAs'

/** Always on screen while an admin looks at someone's account, so it can't be mistaken for their own. */
export function ViewAsBar({ person }: { person: ViewAs }) {
  return (
    <div className="view-as" role="status">
      <p>
        Viewing as <strong>{person.name || 'someone'}</strong> ({person.role}).{' '}
        {person.role === 'student'
          ? 'Nothing you do here is saved.'
          : 'Changes you make here are real.'}
      </p>
      <button
        type="button"
        className="button button--ghost-light button--small"
        onClick={stopViewAs}
      >
        Back to admin
      </button>
    </div>
  )
}
