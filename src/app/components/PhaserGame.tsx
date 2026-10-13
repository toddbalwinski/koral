import { useEffect, useLayoutEffect, useRef } from 'react'
import { onGameEvent } from '@/games/EventBus'
import { startGame } from '@/games/startGame'
import type { GameResult, GameTemplateId, QuestionSet, ScoreUpdate } from '@/lib/types'

type PhaserGameProps = {
  template: GameTemplateId
  questionSet: QuestionSet
  onScoreChange?: (update: ScoreUpdate) => void
  onComplete?: (result: GameResult) => void
}

/**
 * Mounts a Phaser game into a div and destroys it on unmount (Phaser React template
 * pattern). The scene talks back through the EventBus; change `key` to restart.
 */
export function PhaserGame({ template, questionSet, onScoreChange, onComplete }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const parent = containerRef.current
    if (!parent) return
    const game = startGame(template, parent, questionSet)
    return () => game.destroy(true)
  }, [template, questionSet])

  useEffect(
    () => (onScoreChange ? onGameEvent('score-changed', onScoreChange) : undefined),
    [onScoreChange],
  )
  useEffect(() => (onComplete ? onGameEvent('game-complete', onComplete) : undefined), [onComplete])

  return <div ref={containerRef} className="phaser-game" />
}
