import { useCallback, useEffect, useMemo, useState } from 'react'
import { PhaserGame } from '@/app/components/PhaserGame'
import { isMuted, setMuted } from '@/games/sound'
import { GAME_TEMPLATES } from '@/games/templates'
import { errorMessage } from '@/lib/errors'
import type { PlayRound } from '@/lib/play'
import { shuffleRound } from '@/lib/shuffle'
import type {
  AnswerSubmission,
  GameResult,
  GameTemplateId,
  PlayableQuestionSet,
  ScoreUpdate,
} from '@/lib/types'

type SaveState = { status: 'idle' | 'saving' | 'saved' } | { status: 'error'; message: string }

export type GamePlayerProps = {
  title: string
  template: GameTemplateId
  questionSet: PlayableQuestionSet
  shuffleQuestions?: boolean
  shuffleChoices?: boolean
  /** Show points earned per answer. */
  speedBonus?: boolean
  /** Seconds per question, or null/undefined for no timer. */
  timeLimitSeconds?: number | null
  /**
   * Makes the round that grades answers and records the finish. Called again for
   * "Play again", and with the missed question ids for "Practice missed questions".
   */
  newRound: (onlyIds?: string[]) => PlayRound
  /** Called after a round's score is saved. */
  onSaved?: () => void
  onClose: () => void
}

/** Full-screen overlay that plays one game and shows the result with replay controls. */
export function GamePlayer({
  title,
  template,
  questionSet,
  shuffleQuestions = false,
  shuffleChoices = false,
  speedBonus = false,
  timeLimitSeconds = null,
  newRound,
  onSaved,
  onClose,
}: GamePlayerProps) {
  const [round, setRound] = useState(0)
  // The questions this round plays (shuffled once per round, so the game isn't restarted).
  const makeSetup = useCallback(
    (onlyIds?: string[]) => {
      const base = onlyIds
        ? { ...questionSet, questions: questionSet.questions.filter((q) => onlyIds.includes(q.id)) }
        : questionSet
      return {
        play: newRound(onlyIds),
        shuffle: shuffleRound(base, { questions: shuffleQuestions, choices: shuffleChoices }),
      }
    },
    [questionSet, newRound, shuffleQuestions, shuffleChoices],
  )
  const [setup, setSetup] = useState(() => makeSetup())
  const { play, shuffle } = setup
  const [missed, setMissed] = useState<string[]>([])
  const [streak, setStreak] = useState(0)
  const [points, setPoints] = useState(0)
  const [muted, setMutedState] = useState(isMuted)
  const [progress, setProgress] = useState<ScoreUpdate | null>(null)
  const [result, setResult] = useState<GameResult | null>(null)
  const [save, setSave] = useState<SaveState>({ status: 'idle' })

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

  // Grades through the shuffle mapping, and tracks misses and the current streak.
  const onAnswer = useMemo(() => {
    const grade = shuffle.wrapGrade(play.grade)
    return async (answer: AnswerSubmission) => {
      const result = await grade(answer)
      setStreak((s) => (result.isCorrect ? s + 1 : 0))
      setPoints((p) => p + result.points)
      if (!result.isCorrect)
        setMissed((m) => (m.includes(result.questionId) ? m : [...m, result.questionId]))
      return result
    }
  }, [shuffle, play])

  function startRound(onlyIds?: string[]) {
    setSetup(makeSetup(onlyIds))
    setMissed([])
    setStreak(0)
    setPoints(0)
    setProgress(null)
    setResult(null)
    setSave({ status: 'idle' })
    setRound((r) => r + 1)
  }

  const total = shuffle.questionSet.questions.length

  return (
    <div className="game-player" role="dialog" aria-modal="true" aria-label={title}>
      <header className="game-player-bar">
        <span className="game-player-title">
          {GAME_TEMPLATES[template].icon} {title}
          {!play.saves && <span className="pill pill--light">Preview</span>}
        </span>
        <span className="game-player-score">
          ⭐ {progress?.score ?? 0} / {total}
          {speedBonus && <span className="game-player-points"> 🏅 {points} pts</span>}
          {streak >= 2 && <span className="game-player-streak"> 🔥 {streak} in a row!</span>}
        </span>
        <button
          type="button"
          className="button button--ghost-light"
          aria-pressed={muted}
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          onClick={() => {
            setMuted(!muted)
            setMutedState(!muted)
          }}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <button type="button" className="button button--ghost-light" onClick={onClose}>
          Exit
        </button>
      </header>

      <div className="game-player-stage">
        <PhaserGame
          key={round}
          template={template}
          questionSet={shuffle.questionSet}
          timeLimitSeconds={timeLimitSeconds}
          speedBonus={speedBonus}
          onAnswer={onAnswer}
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
                (play.practice
                  ? `Practice done! You got ${result.score} of ${result.total}. This doesn't change your score.`
                  : `Score saved! You got ${result.score} of ${result.total}${speedBonus ? ` and ${result.points ?? points} points` : ''}.`)}
              {save.status === 'error' && `Couldn't save your score: ${save.message}`}
              {!play.saves && 'Preview: scores are not saved.'}
            </span>
            <div className="button-row">
              {save.status === 'error' && (
                <button type="button" className="button button--light" onClick={finish}>
                  Try saving again
                </button>
              )}
              {missed.length > 0 && (
                <button
                  type="button"
                  className="button button--light"
                  onClick={() => startRound(missed)}
                >
                  Practice {missed.length} missed
                </button>
              )}
              <button type="button" className="button button--light" onClick={() => startRound()}>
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
