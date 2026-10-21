import { useCallback, useEffect, useState } from 'react'
import { PhaserGame } from '@/app/components/PhaserGame'
import { GAME_TEMPLATES } from '@/games/templates'
import { errorMessage } from '@/lib/errors'
import type { PlayRound } from '@/lib/play'
import type {
  GameResult,
  GameSettings,
  GameTemplateId,
  PlayableQuestionSet,
  ScoreUpdate,
} from '@/lib/types'

type SaveState = { status: 'idle' | 'saving' | 'saved' } | { status: 'error'; message: string }

export type GamePlayerProps = {
  title: string
  template: GameTemplateId
  questionSet: PlayableQuestionSet
  /** Lives and endless mode, for templates that use them. */
  settings?: GameSettings
  /** The player's best points before this play, or null to not show one (previews). */
  bestPoints?: number | null
  /** Makes the round that grades answers and records the finish. Called again for "Play again". */
  newRound: () => PlayRound
  /** Called after a round's score is saved. */
  onSaved?: () => void
  onClose: () => void
}

/** Full-screen overlay that plays one game and shows the result with replay controls. */
export function GamePlayer({
  title,
  template,
  questionSet,
  settings,
  bestPoints = null,
  newRound,
  onSaved,
  onClose,
}: GamePlayerProps) {
  const info = GAME_TEMPLATES[template]
  const [round, setRound] = useState(0)
  const [play, setPlay] = useState(newRound)
  const [progress, setProgress] = useState<ScoreUpdate | null>(null)
  const [result, setResult] = useState<GameResult | null>(null)
  const [save, setSave] = useState<SaveState>({ status: 'idle' })
  // Fixed for each round: the caller's best changes once this play is saved, and passing
  // that straight through would restart the game under the end screen.
  const [roundBest, setRoundBest] = useState(bestPoints)

  useEffect(() => play.begin(), [play])

  const finish = useCallback(() => {
    if (play.saves) setSave({ status: 'saving' })
    play.finish().then(
      (final) => {
        setResult(final)
        if (!play.saves) return
        setSave({ status: 'saved' })
        onSaved?.()
      },
      (error: unknown) => setSave({ status: 'error', message: errorMessage(error) }),
    )
  }, [play, onSaved])

  const handleComplete = useCallback(
    (finished: GameResult) => {
      setResult(finished)
      finish()
    },
    [finish],
  )

  function playAgain() {
    if (roundBest !== null) {
      setRoundBest(Math.max(roundBest, bestPoints ?? 0, result?.points ?? 0))
    }
    setPlay(newRound())
    setProgress(null)
    setResult(null)
    setSave({ status: 'idle' })
    setRound((r) => r + 1)
  }

  const total = questionSet.questions.length
  const showPoints = info.scoring === 'points'

  return (
    <div className="game-player" role="dialog" aria-modal="true" aria-label={title}>
      <header className="game-player-bar">
        <span className="game-player-title">
          {info.icon} {title}
          {!play.saves && <span className="pill pill--light">Preview</span>}
        </span>
        <span className="game-player-score">
          {showPoints
            ? `⭐ ${progress?.points ?? 0} points`
            : `⭐ ${progress?.score ?? 0} / ${progress?.total ?? total}`}
        </span>
        <button type="button" className="button button--ghost-light" onClick={onClose}>
          Exit
        </button>
      </header>

      <div className="game-player-stage">
        <PhaserGame
          key={round}
          template={template}
          questionSet={questionSet}
          lives={settings?.lives}
          endless={settings?.endless}
          bestPoints={roundBest}
          onAnswer={play.grade}
          onScoreChange={setProgress}
          onComplete={handleComplete}
        />
      </div>

      <footer className="game-player-footer" aria-live="polite">
        {result ? (
          <>
            <span>
              {save.status === 'saving' && 'Saving your score…'}
              {save.status === 'saved' &&
                (showPoints
                  ? `Score saved! You got ${result.points ?? 0} points.`
                  : `Score saved! You got ${result.score} of ${result.total}.`)}
              {save.status === 'error' && `Couldn't save your score: ${save.message}`}
              {!play.saves && 'Preview: scores are not saved.'}
            </span>
            <div className="button-row">
              {save.status === 'error' && (
                <button type="button" className="button button--light" onClick={finish}>
                  Try saving again
                </button>
              )}
              <button type="button" className="button button--light" onClick={playAgain}>
                Play again
              </button>
              <button type="button" className="button button--primary" onClick={onClose}>
                Done
              </button>
            </div>
          </>
        ) : (
          <span>{info.howToPlay}</span>
        )}
      </footer>
    </div>
  )
}
