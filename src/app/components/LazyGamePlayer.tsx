import { lazy, Suspense, useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { GamePlayerProps } from '@/app/components/GamePlayer'

// Phaser is large, so it's only downloaded the first time someone opens a game.
const GamePlayer = lazy(() =>
  import('@/app/components/GamePlayer').then((m) => ({ default: m.GamePlayer })),
)

/**
 * The game over the page. It sits outside the app's root, which is inert while it's open, so Tab
 * can't reach the hidden page behind it; on close, focus goes back to what opened it.
 */
export function LazyGamePlayer(props: GamePlayerProps) {
  useEffect(() => {
    const root = document.getElementById('root')
    const opener = document.activeElement
    root?.setAttribute('inert', '')
    return () => {
      root?.removeAttribute('inert')
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  return createPortal(
    <Suspense
      fallback={
        <div className="game-player">
          <p className="game-player-loading">Loading game…</p>
        </div>
      }
    >
      <GamePlayer {...props} />
    </Suspense>,
    document.body,
  )
}
