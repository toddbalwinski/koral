import { useEffect, useLayoutEffect, useRef } from 'react'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import { startGame } from '@/games/startGame'
import type {
  AnswerResult,
  AnswerSubmission,
  GameResult,
  GameTemplateId,
  PlayableQuestionSet,
  ScoreUpdate,
} from '@/lib/types'

// A slow school network shouldn't leave a child staring at a frozen game.
const GRADE_TIMEOUT_MS = 15_000

type PhaserGameProps = {
  template: GameTemplateId
  questionSet: PlayableQuestionSet
  /** Seconds per question, or null for no timer. */
  timeLimitSeconds: number | null
  speedBonus: boolean
  // Reef Runner. Plain values rather than an object, so a new object each render
  // doesn't restart the game.
  lives?: number | null
  endless?: boolean
  /** The player's best points so far, or null to not show one (previews). */
  bestPoints?: number | null
  /** Grades an answer. The game stays locked until this settles, then shows feedback or asks for a retry. */
  onAnswer: (answer: AnswerSubmission) => Promise<AnswerResult>
  onScoreChange?: (update: ScoreUpdate) => void
  onComplete?: (result: GameResult) => void
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Timed out')), ms)
    promise.then(resolve, reject).finally(() => window.clearTimeout(timer))
  })
}

/**
 * Mounts a Phaser game into a div and destroys it on unmount (Phaser React template
 * pattern). The scene talks back through the EventBus; change `key` to restart.
 */
export function PhaserGame({
  template,
  questionSet,
  timeLimitSeconds,
  speedBonus,
  lives = null,
  endless = false,
  bestPoints = null,
  onAnswer,
  onScoreChange,
  onComplete,
}: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const parent = containerRef.current
    if (!parent) return
<<<<<<< HEAD
    const game = startGame(template, parent, questionSet, {
      timeLimitSeconds,
      speedBonus,
      lives,
      endless,
      bestPoints,
    })
    return () => game.destroy(true)
  }, [template, questionSet, timeLimitSeconds, speedBonus, lives, endless, bestPoints])
=======
    const game = startGame(template, parent, questionSet, { timeLimitSeconds, speedBonus })
    // Phaser removes a destroyed game's canvas on its next frame. A replacement game
    // (StrictMode remount, "Play again") can measure the page while that canvas is still
    // there and then read taps at the wrong position, because Phaser only re-measures when
    // the size changes, not the position. Re-measure once the old canvas is gone.
    const remeasure = [100, 600].map((ms) => window.setTimeout(() => game.scale.refresh(), ms))
    return () => {
      remeasure.forEach(window.clearTimeout)
      game.destroy(true)
    }
  }, [template, questionSet, timeLimitSeconds, speedBonus])
>>>>>>> origin/main

  useEffect(
    () =>
      onGameEvent('answer', (answer) => {
        withTimeout(onAnswer(answer), GRADE_TIMEOUT_MS).then(
          (result) => emitGameEvent('answer-result', result),
          () => emitGameEvent('answer-failed', { questionId: answer.questionId }),
        )
      }),
    [onAnswer],
  )
  useEffect(
    () => (onScoreChange ? onGameEvent('score-changed', onScoreChange) : undefined),
    [onScoreChange],
  )
  useEffect(() => (onComplete ? onGameEvent('game-complete', onComplete) : undefined), [onComplete])

  return <div ref={containerRef} className="phaser-game" />
}
