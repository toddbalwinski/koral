import { useCallback, useRef, useState } from 'react'
import { PhaserGame } from '@/app/components/PhaserGame'
import { GAME_TEMPLATES } from '@/games/templates'
import { errorMessage } from '@/lib/errors'
import type { GameResult, GameTemplateId, QuestionSet, ScoreUpdate } from '@/lib/types'

type SaveState = { status: 'idle' | 'saving' | 'saved' } | { status: 'error'; message: string }

export type GamePlayerProps = {
  title: string
  template: GameTemplateId
  questionSet: QuestionSet
  /** Called once per finished round. Omit for previews, where nothing is saved. */
  onFinish?: (result: GameResult, startedAt: Date) => Promise<void>
  onClose: () => void
}

/** Full-screen overlay that plays one game and shows the result with replay controls. */
export function GamePlayer({ title, template, questionSet, onFinish, onClose }: GamePlayerProps) {
  const [round, setRound] = useState(0)
  const [progress, setProgress] = useState<ScoreUpdate | null>(null)
  const [result, setResult] = useState<GameResult | null>(null)
  const [save, setSave] = useState<SaveState>({ status: 'idle' })
  const startedAt = useRef(new Date())

  const handleComplete = useCallback(
    (finished: GameResult) => {
      setResult(finished)
      if (!onFinish) return
      setSave({ status: 'saving' })
      onFinish(finished, startedAt.current).then(
        () => setSave({ status: 'saved' }),
        (error: unknown) => setSave({ status: 'error', message: errorMessage(error) }),
      )
    },
    [onFinish],
  )

  function playAgain() {
    startedAt.current = new Date()
    setProgress(null)
    setResult(null)
    setSave({ status: 'idle' })
    setRound((r) => r + 1)
  }

  const total = questionSet.questions.length

  return (
    <div className="game-player" role="dialog" aria-modal="true" aria-label={title}>
      <header className="game-player-bar">
        <span className="game-player-title">
          {GAME_TEMPLATES[template].icon} {title}
          {!onFinish && <span className="pill pill--light">Preview</span>}
        </span>
        <span className="game-player-score">
          ⭐ {progress?.score ?? 0} / {total}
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
          onScoreChange={setProgress}
          onComplete={handleComplete}
        />
      </div>

      <footer className="game-player-footer" aria-live="polite">
        {result ? (
          <>
            <span>
              {save.status === 'saving' && 'Saving your score…'}
              {save.status === 'saved' && 'Score saved!'}
              {save.status === 'error' && `Couldn't save your score: ${save.message}`}
              {!onFinish && 'Preview: scores are not saved.'}
            </span>
            <div className="button-row">
              <button type="button" className="button button--light" onClick={playAgain}>
                Play again
              </button>
              <button type="button" className="button button--primary" onClick={onClose}>
                Done
              </button>
            </div>
          </>
        ) : (
          <span>Tap the target with the right answer.</span>
        )}
      </footer>
    </div>
  )
}
