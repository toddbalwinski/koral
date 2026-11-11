import { useEffect, useRef } from 'react'
import type { ReefWorldData } from '@/games/reef-world/ReefWorldScene'

/**
 * The explorable reef. Phaser is imported on demand (it's large) and destroyed on unmount.
 * Keep `data` stable between renders or the world restarts.
 */
export function ReefWorld({ data, label }: { data: ReefWorldData; label: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const parent = ref.current
    if (!parent) return
    let stop = () => {}
    let cancelled = false
    void import('@/games/reef-world/startReefWorld').then(({ startReefWorld }) => {
      if (cancelled) return
      const game = startReefWorld(parent, data)
      // As in PhaserGame: re-measure once a destroyed predecessor's canvas is gone.
      const remeasure = [100, 600].map((ms) => window.setTimeout(() => game.scale.refresh(), ms))
      stop = () => {
        remeasure.forEach(window.clearTimeout)
        game.destroy(true)
      }
    })
    return () => {
      cancelled = true
      stop()
    }
  }, [data])

  return <div ref={ref} className="reef-world" role="img" aria-label={label} />
}
