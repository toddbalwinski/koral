import { useEffect, useLayoutEffect, useRef } from 'react'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import { startGame } from '@/games/startGame'
import { TypedAnswerPanel } from '@/app/components/TypedAnswerPanel'
import type { EquippedCosmetics } from '@/lib/cosmetics'
import type {
  AnswerResult,
  AnswerSubmission,
  GameResult,
  ArcadeTemplateId,
  PlayableQuestionSet,
  ScoreUpdate,
} from '@/lib/types'

type PhaserGameProps = {
  /** Holds the game still (timers, movement, input) without restarting it. */
  paused?: boolean
  template: ArcadeTemplateId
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
  /** What the student wears; keep the same object between renders or the game restarts. */
  cosmetics?: EquippedCosmetics
  /** Grades an answer (rejecting after a timeout). The game stays locked until this settles, then shows feedback or asks for a retry. */
  onAnswer: (answer: AnswerSubmission) => Promise<AnswerResult>
  onScoreChange?: (update: ScoreUpdate) => void
  onComplete?: (result: GameResult) => void
  /** A new question is on screen (for read-aloud). */
  onQuestionShown?: (question: { prompt: string; choices: string[] }) => void
  /** A question's clock started (students' plays tell the server). */
  onQuestionTimed?: (questionId: string, round: number) => void
}

/**
 * Mounts a Phaser game into a div and destroys it on unmount (Phaser React template
 * pattern). The scene talks back through the EventBus; change `key` to restart.
 */
export function PhaserGame({
  paused = false,
  template,
  questionSet,
  timeLimitSeconds,
  speedBonus,
  lives = null,
  endless = false,
  bestPoints = null,
  cosmetics,
  onAnswer,
  onScoreChange,
  onComplete,
  onQuestionShown,
  onQuestionTimed,
}: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<ReturnType<typeof startGame> | null>(null)

  useLayoutEffect(() => {
    const parent = containerRef.current
    if (!parent) return
    const game = startGame(template, parent, questionSet, {
      timeLimitSeconds,
      speedBonus,
      lives,
      endless,
      bestPoints,
      cosmetics,
    })
    gameRef.current = game
    // Phaser removes a destroyed game's canvas on its next frame. A replacement game
    // (StrictMode remount, "Play again") can measure the page while that canvas is still
    // there and then read taps at the wrong position, because Phaser only re-measures when
    // the size changes, not the position. Re-measure once the old canvas is gone.
    const remeasure = [100, 600].map((ms) => window.setTimeout(() => game.scale.refresh(), ms))
    // The same for any later layout change that moves or resizes the canvas (a bar above it
    // appearing, a font loading, a toolbar wrapping): watching the page catches those too.
    const resized = new ResizeObserver(() => game.scale.refresh())
    resized.observe(parent)
    resized.observe(document.body)
    return () => {
      remeasure.forEach(window.clearTimeout)
      resized.disconnect()
      gameRef.current = null
      game.destroy(true)
    }
  }, [template, questionSet, timeLimitSeconds, speedBonus, lives, endless, bestPoints, cosmetics])

  useEffect(() => {
    if (!paused) return
    const game = gameRef.current
    game?.pause()
    return () => game?.resume()
  }, [paused])

  useEffect(
    () =>
      onGameEvent('answer', (answer) => {
        onAnswer(answer).then(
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
  useEffect(
    () => (onQuestionShown ? onGameEvent('question-shown', onQuestionShown) : undefined),
    [onQuestionShown],
  )
  useEffect(
    () =>
      onQuestionTimed
        ? onGameEvent('question-timed', ({ questionId, round }) =>
            onQuestionTimed(questionId, round),
          )
        : undefined,
    [onQuestionTimed],
  )

  return (
    <>
      {/* Only on a phone held upright (play.css), where the 4:3 game is too small to tap well. */}
      <p className="phone-turn-hint">Turn your phone sideways for bigger answers.</p>
      <div ref={containerRef} className="phaser-game" />
      <TypedAnswerPanel />
    </>
  )
}
