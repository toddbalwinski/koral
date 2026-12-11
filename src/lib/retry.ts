// Answers on flaky school Wi-Fi: retry a request that failed for network reasons instead of asking the
// student to tap again. Only safe for idempotent calls (`submit_answer` returns the stored answer for a
// question it already has, so a repeat can't count twice).

/** Waits between attempts, about 2 minutes in all; after that the caller's error path takes over. */
export const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 15_000, 15_000, 30_000, 30_000]

/** True for failures worth retrying: offline, a fetch that never reached the server, or our own timeout. */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : ''
  // Chrome "Failed to fetch", Firefox "NetworkError", Safari "Load failed"; "Timed out" is GamePlayer's.
  return /failed to fetch|networkerror|load failed|timed out/i.test(message)
}

/**
 * Runs `attempt`, retrying network failures after each delay. `onWaiting(true)` fires when the first
 * retry is scheduled and `onWaiting(false)` when the call finally settles. Other errors throw at once.
 */
export async function retrying<T>(
  attempt: () => Promise<T>,
  {
    delays = RETRY_DELAYS_MS,
    onWaiting = () => {},
    sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  }: {
    delays?: readonly number[]
    onWaiting?: (waiting: boolean) => void
    sleep?: (ms: number) => Promise<void>
  } = {},
): Promise<T> {
  let waited = false
  try {
    for (let i = 0; ; i++) {
      try {
        return await attempt()
      } catch (error) {
        if (i >= delays.length || !isNetworkError(error)) throw error
        if (!waited) onWaiting((waited = true))
        await sleep(delays[i])
      }
    }
  } finally {
    if (waited) onWaiting(false)
  }
}

/** Rejects with "Timed out" if the promise hasn't settled within `ms`. */
export function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Timed out')), ms)
    promise.then(resolve, reject).finally(() => window.clearTimeout(timer))
  })
}
