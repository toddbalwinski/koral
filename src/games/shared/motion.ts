/**
 * True when the player asked for less motion (prefers-reduced-motion). Every scene and the
 * juice kit use this one check (context/game-design.md §4.3). False outside a browser.
 */
export function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  )
}
