const WINDOW = 60
const SLOW_AVERAGE_MS = 40

/**
 * Watches frame times and calls `onSlow` once, the first time a run of 60 frames averages over
 * 40 ms (under 25 fps). The scene answers by dropping to low detail.
 */
export function createFrameGuard(onSlow: () => void): { tick(dtMs: number): void } {
  let total = 0
  let frames = 0
  let fired = false
  return {
    tick(dtMs) {
      if (fired) return
      total += dtMs
      if (++frames < WINDOW) return
      if (total / WINDOW > SLOW_AVERAGE_MS) {
        fired = true
        onSlow()
      }
      total = 0
      frames = 0
    },
  }
}
