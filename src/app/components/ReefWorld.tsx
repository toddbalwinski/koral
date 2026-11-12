import { useEffect, useRef } from 'react'
import { emitGameEvent } from '@/games/EventBus'
import type { ReefWorldData, WorldLive } from '@/games/reef-world/types'

type Props = Omit<ReefWorldData, 'live'> & {
  live: WorldLive
  label: string
}

/**
 * The explorable reef. Phaser is imported on demand (it's large) and destroyed on unmount.
 * Changing `live` updates the open world; changing anything else restarts it.
 */
export function ReefWorld({
  live,
  avatar,
  classmates,
  water,
  lowDetail,
  mode,
  nameTags,
  label,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const latest = useRef(live)

  useEffect(() => {
    latest.current = live
    emitGameEvent('world-live', live)
  }, [live])

  useEffect(() => {
    const parent = ref.current
    if (!parent) return
    let stop = () => {}
    let cancelled = false
    void import('@/games/reef-world/startReefWorld').then(({ startReefWorld }) => {
      if (cancelled) return
      const game = startReefWorld(parent, {
        live: latest.current,
        avatar,
        classmates,
        water,
        lowDetail,
        mode,
        nameTags,
      })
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
  }, [avatar, classmates, water, lowDetail, mode, nameTags])

  return <div ref={ref} className="reef-world" role="img" aria-label={label} />
}
