import { useEffect } from 'react'
import type { MutableRefObject } from 'react'
import { playSound } from '@/games/sound'

/**
 * The countdown, when the game has a timer: updates the seconds left four times a second, and
 * running out answers -1, like the arcade games.
 */
export function useQuizTimer({
  limit,
  answering,
  shownAt,
  onTick,
  onTimeUp,
}: {
  limit: number | null
  answering: boolean
  shownAt: MutableRefObject<number>
  onTick: (secondsLeft: number) => void
  onTimeUp: () => void
}) {
  useEffect(() => {
    if (limit === null || !answering) return
    const timer = window.setInterval(() => {
      const left = Math.max(0, limit - (performance.now() - shownAt.current) / 1000)
      onTick(Math.ceil(left))
      if (left <= 0) {
        playSound('timeup')
        onTimeUp()
      }
    }, 250)
    return () => window.clearInterval(timer)
  }, [limit, answering, shownAt, onTick, onTimeUp])
}
