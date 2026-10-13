import { lazy, Suspense } from 'react'
import type { GamePlayerProps } from '@/app/components/GamePlayer'

// Phaser is large, so it's only downloaded the first time someone opens a game.
const GamePlayer = lazy(() =>
  import('@/app/components/GamePlayer').then((m) => ({ default: m.GamePlayer })),
)

export function LazyGamePlayer(props: GamePlayerProps) {
  return (
    <Suspense
      fallback={
        <div className="game-player">
          <p className="game-player-loading">Loading game…</p>
        </div>
      }
    >
      <GamePlayer {...props} />
    </Suspense>
  )
}
