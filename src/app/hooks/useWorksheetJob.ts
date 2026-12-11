import { useEffect, useState, useSyncExternalStore } from 'react'
import { getWorksheetJobState, subscribeWorksheetJob } from '@/lib/worksheetJob'
import type { WorksheetJobState } from '@/lib/worksheetJob'

/** The worksheet draft running (or finished) in this tab, kept across panels and pages. */
export function useWorksheetJob(): WorksheetJobState {
  return useSyncExternalStore(subscribeWorksheetJob, getWorksheetJobState)
}

/** Date.now(), refreshed every `ms` while `active` (for progress bars and counters). */
export function useNow(active: boolean, ms = 250): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const tick = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(tick)
  }, [active, ms])
  return now
}

const NOTIFY_KEY = 'koral.draftNotify'

/** Browser notifications are available here at all (not in every browser or embedded view). */
export function canNotify(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

/** The teacher asked to be told in the browser (and allowed it). */
export function wantsNotify(): boolean {
  if (!canNotify() || Notification.permission !== 'granted') return false
  try {
    return localStorage.getItem(NOTIFY_KEY) === '1'
  } catch {
    return false
  }
}

/** Turns browser notifications on (asking the browser if needed) or off; returns whether on. */
export async function setNotify(on: boolean): Promise<boolean> {
  if (!canNotify()) return false
  let granted = Notification.permission === 'granted'
  if (on && Notification.permission === 'default') {
    granted = (await Notification.requestPermission()) === 'granted'
  }
  const enabled = on && granted
  try {
    localStorage.setItem(NOTIFY_KEY, enabled ? '1' : '0')
  } catch {
    // Private mode: the choice lasts this visit only (Notification.permission still holds).
  }
  return enabled
}
