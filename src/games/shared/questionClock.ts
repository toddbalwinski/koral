import type { Scene, Time } from 'phaser'
import { GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import { playSound } from '@/games/sound'

const BAR_HEIGHT = 12

/**
 * Times one question: always measures elapsed time (for the speed bonus), and when the
 * game has a time limit also draws a shrinking bar across the top and calls `onExpire`.
 */
export function createQuestionClock(scene: Scene, timeLimitSeconds: number | null) {
  const bar = scene.add
    .rectangle(0, 0, WIDTH, BAR_HEIGHT, 0xffffff, 0.9)
    .setOrigin(0, 0)
    .setDepth(20)
    .setVisible(false)
  let startedAt = 0
  let timer: Time.TimerEvent | null = null
  let warning: Time.TimerEvent | null = null
  let ticks: Time.TimerEvent[] = []

  function stop() {
    timer?.remove()
    warning?.remove()
    for (const tick of ticks) tick.remove()
    ticks = []
    timer = null
    warning = null
    scene.tweens.killTweensOf(bar)
    bar.setVisible(false)
  }

  return {
    /** `stretch` scales the time limit for this question (slow-mo). */
    start(onExpire: () => void, stretch = 1) {
      stop()
      startedAt = scene.time.now
      if (timeLimitSeconds === null) return
      const ms = timeLimitSeconds * 1000 * stretch
      bar.setScale(1, 1).setFillStyle(0xffffff, 0.9).setVisible(true)
      scene.tweens.add({ targets: bar, scaleX: 0, duration: ms, ease: 'Linear' })
      // The bar turns red for the last quarter.
      warning = scene.time.delayedCall(ms * 0.75, () => bar.setFillStyle(0xe5484d, 0.95))
      // A tick each second for the last three.
      ticks = [3, 2, 1]
        .filter((s) => ms > s * 1000)
        .map((s) => scene.time.delayedCall(ms - s * 1000, () => playSound('tick')))
      timer = scene.time.delayedCall(ms, () => {
        timer = null
        bar.setVisible(false)
        onExpire()
      })
    },
    stop,
    elapsedMs: () => Math.round(scene.time.now - startedAt),
  }
}
