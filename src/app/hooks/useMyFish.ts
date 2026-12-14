import { useMemo, useState } from 'react'
import { useAsync } from '@/app/hooks/useAsync'
import { useSession } from '@/app/hooks/useSession'
import { randomAvatar } from '@/lib/avatars'
import type { Avatar } from '@/lib/avatars'
import { getMyAvatar, listClassAvatars, saveMyAvatar } from '@/lib/avatarsApi'
import { errorMessage } from '@/lib/errors'
import { viewingAs } from '@/lib/viewAs'

/** The student's own fish in the reef world (and making or changing it), and classmates' fish. */
export function useMyFish(classId: string, onError: (message: string) => void) {
  const session = useSession()
  const [avatarRev, setAvatarRev] = useState(0)
  const saved = useAsync(getMyAvatar, [avatarRev])
  // Not reloaded when your own fish changes: it is filtered out below, and a new list would restart the world.
  const mates = useAsync(() => listClassAvatars(classId), [classId])
  const [editing, setEditing] = useState(false)
  const [savingFish, setSavingFish] = useState(false)
  const firstLook = useMemo(() => randomAvatar(), [])
  // An admin viewing as a student can't save a fish, so they swim as one kept in this tab: the
  // student's, the one they just tried, or a random one ("Make your fish!" can't be closed).
  const [tried, setTried] = useState<Avatar | null>(null)
  const avatar =
    viewingAs() && saved.data !== undefined
      ? { ...saved, data: tried ?? saved.data ?? firstLook }
      : saved
  const myId = viewingAs()?.id ?? session?.user.id
  const classmates = useMemo(
    () => (mates.data ?? []).filter((m) => m.studentId !== myId),
    [mates.data, myId],
  )

  function saveFish(a: Avatar) {
    if (viewingAs()) {
      setTried(a)
      setEditing(false)
      return
    }
    setSavingFish(true)
    saveMyAvatar(a)
      .then(() => {
        setEditing(false)
        setAvatarRev((r) => r + 1)
      })
      .catch((err: unknown) => onError(errorMessage(err)))
      .finally(() => setSavingFish(false))
  }

  return { avatar, classmates, editing, setEditing, savingFish, firstLook, saveFish }
}
