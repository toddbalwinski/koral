import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/** Whether the page is full screen (Esc or the browser can leave it), and a toggle for `ref`. */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const update = () => setFull(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  function toggle() {
    if (full) void document.exitFullscreen()
    else void ref.current?.requestFullscreen()
  }
  return [full, toggle] as const
}
