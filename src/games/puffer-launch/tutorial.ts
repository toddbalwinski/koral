// Whether this device has seen Puffer Launch's how-to-play demo. Kept per device in
// localStorage (like the mute setting): it isn't progress, only a hint not to repeat.

const KEY = 'koral.tutorial.puffer-launch'

type Store = Pick<Storage, 'getItem' | 'setItem'>

function deviceStore(): Store | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    // Storage can be blocked (private windows, strict settings).
    return null
  }
}

/** True once the tutorial was dismissed here. Unreadable storage counts as not seen. */
export function tutorialSeen(store: Store | null = deviceStore()): boolean {
  try {
    return store?.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/** Remembers that the tutorial was dismissed, when storage allows it. */
export function markTutorialSeen(store: Store | null = deviceStore()) {
  try {
    store?.setItem(KEY, '1')
  } catch {
    // Not remembered: the demo shows again next time, which is harmless.
  }
}
