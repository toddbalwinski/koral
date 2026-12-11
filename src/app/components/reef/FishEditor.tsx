import { AvatarEditor } from '@/app/components/AvatarEditor'
import type { Avatar } from '@/lib/avatars'

/** Make your fish (first visit to the world) or change it. */
export function FishEditor({
  avatar,
  firstLook,
  busy,
  onSave,
  onCancel,
}: {
  /** Null before the student has a fish. */
  avatar: Avatar | null
  /** The random fish a new student starts from. */
  firstLook: Avatar
  busy: boolean
  onSave: (avatar: Avatar) => void
  onCancel: () => void
}) {
  return (
    <section className="avatar-panel" aria-label="Make your fish">
      <h2>{avatar === null ? 'Make your fish!' : 'Change your fish'}</h2>
      <AvatarEditor
        key={avatar ? 'mine' : 'new'}
        value={avatar ?? firstLook}
        busy={busy}
        onSave={onSave}
      />
      {avatar && (
        <button type="button" className="button button--ghost button--small" onClick={onCancel}>
          Cancel
        </button>
      )}
    </section>
  )
}
