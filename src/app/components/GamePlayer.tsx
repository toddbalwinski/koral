import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EndScreen } from '@/app/components/EndScreen'
import { QuizStage } from '@/app/components/QuizStage'
import { isMuted, setMuted } from '@/games/sound'
import { GAME_TEMPLATES, playableTemplate } from '@/games/templates'
import { errorMessage } from '@/lib/errors'
import { reportError } from '@/lib/errorReporting'
import { retrying } from '@/lib/retry'
import type { EquippedCosmetics } from '@/lib/cosmetics'
import { endScreenModel } from '@/lib/endScreen'
import type { FinishedRound, PlayRound } from '@/lib/play'
import { templateFits } from '@/lib/questionSet'
import { shuffleRound } from '@/lib/shuffle'
import {
  canReadAloud,
  questionSpeech,
  readAloudOn,
  setReadAloud,
  speak,
  stopSpeaking,
} from '@/lib/speech'
import type {
  AnswerSubmission,
  GameResult,
  GameTemplateId,
  PlayableQuestionSet,
  ScoreUpdate,
} from '@/lib/types'

// Phaser is large: only the arcade games load it, so the Quiz never downloads it.
const PhaserGame = lazy(() =>
  import('@/app/components/PhaserGame').then((m) => ({ default: m.PhaserGame })),
)

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Timed out')), ms)
    promise.then(resolve, reject).finally(() => window.clearTimeout(timer))
  })
}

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
  /** Reef Runner: wrong answers allowed before the game ends, or null for no limit. */
  lives?: number | null
  /** Reef Runner: repeat the questions in new rounds until the lives run out. */
  endless?: boolean
  /** The player's best points before this play, or null to not show one (previews). */
  bestPoints?: number | null
  /**
   * The student's best earlier play (right answers and points), for "New best!" on the end
   * screen. Null for a first play and for previews.
   */
  previousBest?: { score: number; points: number } | null
  /** What the student wears in the game (game-design §12). */
  cosmetics?: EquippedCosmetics
  /** The teacher turned read-aloud on for this student: it starts on. */
  readAloudSupport?: boolean
  /** False when the class has rewards off: coins still accrue but aren't shown. */
  showCoins?: boolean
  /**
   * Makes the round that grades answers and records the finish. Called again for
   * "Play again", and with the missed question ids for "Practice missed questions".
   */
  newRound: (onlyIds?: string[]) => PlayRound
  /** Start with a practice round of just these questions (from the student's home). */
  practiceIds?: string[]
  /** Called after a round's score is saved. */
  onSaved?: () => void
  /** Why the game can't be played again ("No tries left", "Closed"), or null. Hides Play again. */
  playAgainLock?: string | null
  onClose: () => void
}

/** Full-screen overlay that plays one game and shows the result with replay controls. */
export function GamePlayer({
  title,
  template: savedTemplate,
  questionSet,
  shuffleQuestions = false,
  shuffleChoices = false,
  speedBonus = false,
  timeLimitSeconds = null,
  lives = null,
  endless = false,
  bestPoints = null,
  previousBest = null,
  cosmetics,
  readAloudSupport = false,
  showCoins = true,
  newRound,
  practiceIds,
  onSaved,
  playAgainLock = null,
  onClose,
}: GamePlayerProps) {
  // A template this version doesn't know (see isKnownTemplate) plays as Quiz.
  const template = playableTemplate(savedTemplate)
  const info = GAME_TEMPLATES[template]
  const showPoints = speedBonus || info.scoring === 'points'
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
  const [setup, setSetup] = useState(() => makeSetup(practiceIds))
  const { play, shuffle } = setup
  const [missed, setMissed] = useState<string[]>([])
  // question id -> why the right answer is right, for the end screen's practice list.
  const [explanations, setExplanations] = useState<Record<string, string>>({})
  const [offline, setOffline] = useState(false)
  const [streak, setStreak] = useState(0)
  const [points, setPoints] = useState(0)
  const [muted, setMutedState] = useState(isMuted)
  // Read-aloud: the question on screen, and whether to read each one as it appears.
  const [readAloud, setReadAloudState] = useState(() => readAloudSupport || readAloudOn())
  const shownQuestion = useRef<{ prompt: string; choices: string[] } | null>(null)
  const onQuestionShown = useCallback(
    (question: { prompt: string; choices: string[] }) => {
      shownQuestion.current = question
      if (readAloud) speak(questionSpeech(question.prompt, question.choices))
    },
    [readAloud],
  )
  const onQuestionTimed = useCallback(
    (questionId: string, round: number) => play.questionStarted?.(questionId, round),
    [play],
  )
  useEffect(() => stopSpeaking, [])
  const [progress, setProgress] = useState<ScoreUpdate | null>(null)
  const [result, setResult] = useState<GameResult | null>(null)
  const [save, setSave] = useState<SaveState>({ status: 'idle' })
  const [final, setFinal] = useState<FinishedRound | null>(null)
  // The end screen waits for the scene's short "Level complete!" moment.
  const [showEnd, setShowEnd] = useState(false)
  const [best, setBest] = useState(previousBest)
  // Fixed for each round: the caller's best changes once this play is saved, and passing
  // that straight through would restart the game under the end screen.
  const [roundBest, setRoundBest] = useState(bestPoints)

  useEffect(() => play.begin(), [play])

  // Show the end screen a moment after the game ends; cancelled if a new round starts first.
  const finished = result !== null
  useEffect(() => {
    if (!finished) return
    const timer = window.setTimeout(() => setShowEnd(true), 1200)
    return () => window.clearTimeout(timer)
  }, [finished, round])

  const finish = useCallback(() => {
    if (play.saves) setSave({ status: 'saving' })
    play.finish().then(
      (final) => {
        setResult(final)
        setFinal(final)
        if (!play.saves) return
        setSave({ status: 'saved' })
        onSaved?.()
      },
      (error: unknown) => {
        reportError(error, 'Save failed')
        setSave({ status: 'error', message: errorMessage(error) })
      },
    )
  }, [play, onSaved])

  const handleComplete = useCallback(
    (finished: GameResult) => {
      setResult(finished)
      finish()
    },
    [finish],
  )

  // Grades through the shuffle mapping, and tracks misses and the current streak. A slow
  // school network shouldn't leave a child staring at a frozen game: after 15 s the answer
  // fails and the game asks to try again.
  const onAnswer = useMemo(() => {
    const grade = shuffle.wrapGrade(play.grade)
    return async (answer: AnswerSubmission) => {
      // On a dropped connection the answer keeps retrying (safe: the server keeps one per question).
      const result = await retrying(() => withTimeout(grade(answer), 15_000), {
        onWaiting: setOffline,
      }).catch((error: unknown) => {
        reportError(error, 'Answer failed')
        throw error
      })
      setStreak((s) => (result.isCorrect ? s + 1 : 0))
      setPoints((p) => p + result.points)
      if (!result.isCorrect)
        setMissed((m) => (m.includes(result.questionId) ? m : [...m, result.questionId]))
      const why = result.explanation
      if (why) setExplanations((e) => ({ ...e, [result.questionId]: why }))
      return result
    }
  }, [shuffle, play])

  function startRound(onlyIds?: string[]) {
    // Practice plays don't count toward the best, so they don't raise it either.
    if (roundBest !== null && !play.practice) {
      setRoundBest(Math.max(roundBest, bestPoints ?? 0, result?.points ?? 0))
    }
    // This play becomes part of the best for the next one (practice and previews don't count).
    if (play.saves && !play.practice && final) {
      setBest({
        score: Math.max(best?.score ?? 0, final.score),
        points: Math.max(best?.points ?? 0, final.points ?? 0),
      })
    }
    setFinal(null)
    setShowEnd(false)
    setSetup(makeSetup(onlyIds))
    setMissed([])
    setExplanations({})
    setStreak(0)
    setPoints(0)
    setProgress(null)
    setResult(null)
    setSave({ status: 'idle' })
    setRound((r) => r + 1)
  }

  const total = shuffle.questionSet.questions.length
  const model =
    final &&
    endScreenModel(
      {
        score: final.score,
        total: final.total,
        questions: total,
        endless,
        practice: play.practice === true,
        review: play.review === true,
        saved: play.saves,
        stars: final.stars,
        missedPrompts: missed.map(
          (id) => shuffle.questionSet.questions.find((q) => q.id === id)?.prompt ?? '',
        ),
        points: showPoints ? (final.points ?? points) : undefined,
      },
      play.saves && best
        ? { stars: final.previousBestStars ?? 0, score: best.score, points: best.points }
        : null,
      showCoins ? final.coinsAwarded : null,
    )

  return (
    <div className="game-player" role="dialog" aria-modal="true" aria-label={title}>
      <header className="game-player-bar">
        <span className="game-player-title">
          {title}
          {!play.saves && <span className="pill pill--light">Preview</span>}
        </span>
        <span className="game-player-score">
          <span className="num">
            {progress?.score ?? 0} / {progress?.total ?? total}
          </span>{' '}
          right
          {showPoints && (
            <span className="game-player-points num">{points.toLocaleString()} pts</span>
          )}
          {streak >= 2 && <span className="game-player-streak">{streak} in a row!</span>}
        </span>
        <button
          type="button"
          className="button button--ghost-light"
          onClick={() => {
            setMuted(!muted)
            setMutedState(!muted)
          }}
        >
          {muted ? 'Unmute' : 'Mute'}
        </button>
        {canReadAloud() && (
          <button
            type="button"
            className="button button--ghost-light"
            aria-pressed={readAloud}
            onClick={() => {
              const on = !readAloud
              setReadAloud(on)
              setReadAloudState(on)
              const question = shownQuestion.current
              if (on && question) speak(questionSpeech(question.prompt, question.choices))
            }}
          >
            Read aloud
          </button>
        )}
        <button type="button" className="button button--ghost-light" onClick={onClose}>
          Exit
        </button>
      </header>

      <div className="game-player-stage">
        {template === 'quiz' || !templateFits(template, shuffle.questionSet.questions) ? (
          <QuizStage
            key={round}
            questionSet={shuffle.questionSet}
            timeLimitSeconds={timeLimitSeconds}
            onAnswer={onAnswer}
            onScoreChange={setProgress}
            onComplete={handleComplete}
            onQuestionShown={onQuestionShown}
            onQuestionTimed={onQuestionTimed}
          />
        ) : (
          <Suspense fallback={<p className="game-player-loading">Loading the game…</p>}>
            <PhaserGame
              key={round}
              template={template}
              questionSet={shuffle.questionSet}
              timeLimitSeconds={timeLimitSeconds}
              speedBonus={speedBonus}
              lives={lives}
              endless={endless}
              bestPoints={play.practice ? null : roundBest}
              cosmetics={cosmetics}
              onAnswer={onAnswer}
              onScoreChange={setProgress}
              onComplete={handleComplete}
              onQuestionTimed={onQuestionTimed}
            />
          </Suspense>
        )}
        {result && showEnd && (
          <EndScreen
            model={save.status === 'error' ? null : model}
            saveError={save.status === 'error' ? save.message : null}
            onRetrySave={finish}
            missedCount={missed.length}
            explanations={Object.fromEntries(
              missed.flatMap((id) => {
                const prompt = shuffle.questionSet.questions.find((q) => q.id === id)?.prompt
                return prompt && explanations[id] ? [[prompt, explanations[id]]] : []
              }),
            )}
            onPractice={() => startRound(missed)}
            onPlayAgain={() => startRound()}
            playAgainLock={play.practice ? null : playAgainLock}
            onDone={onClose}
          />
        )}
      </div>

      <footer className="game-player-footer" aria-live="polite">
        <span>
          {offline
            ? "No internet right now. Your answer will send as soon as you're back online."
            : result
              ? ''
              : info.howToPlay}
        </span>
      </footer>
    </div>
  )
}
