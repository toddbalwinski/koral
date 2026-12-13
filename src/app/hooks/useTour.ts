import { useCallback, useState } from 'react'
import { tourSeen } from '@/lib/tour'
import type { TourId } from '@/lib/tour'
import type { Profile } from '@/lib/profiles'
import { viewingAs } from '@/lib/viewAs'

/**
 * The first-visit walkthrough: opens by itself once `ready`, only if neither this account nor this
 * device has seen it, and never after `missed` (they've already gone off to do something). `start`
 * replays it any time.
 */
export function useTour(id: TourId, profile: Profile, ready: boolean, missed = false) {
  // Read once: opening the walkthrough marks it seen, which must not close it.
  const [seen] = useState(
    () => viewingAs() !== null || profile.tours_seen.includes(id) || tourSeen(id),
  )
  const [asked, setAsked] = useState(false)
  const [over, setOver] = useState(false)
  // Once missed, always missed this visit: coming back from a game must not pop it open.
  if (missed && !over) setOver(true)
  const end = useCallback(() => {
    setAsked(false)
    setOver(true)
  }, [])
  const start = useCallback(() => setAsked(true), [])
  return { touring: asked || (ready && !seen && !over && !missed), start, end }
}
