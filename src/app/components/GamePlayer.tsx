import { useCallback, useEffect, useRef, useState } from 'react'
import { EndScreen } from '@/app/components/EndScreen'
import { GameNotice } from '@/app/components/GameNotice'
import { GamePlayerBar } from '@/app/components/GamePlayerBar'
import { GameStage } from '@/app/components/GameStage'
import { GameStart } from '@/app/components/GameStart'
import { HowToPlay } from '@/app/components/HowToPlay'
import { useAnswerTally } from '@/app/hooks/useAnswerTally'
import { useReadAloud } from '@/app/hooks/useReadAloud'
import { useRoundFinish } from '@/app/hooks/useRoundFinish'
import { GAME_TEMPLATES, playableTemplate } from '@/games/templates'
import type { EquippedCosmetics } from '@/lib/cosmetics'
import { endScreenModel, missedExplanations, missedPrompts } from '@/lib/endScreen'
import { errorMessage } from '@/lib/errors'
import { gameFacts } from '@/lib/gameFacts'
import { isPlayGone } from '@/lib/play'
import type { PlayRound } from '@/lib/play'
import { shuffleRound } from '@/lib/shuffle'
import type { GameTemplateId, PlayableQuestionSet, ScoreUpdate } from '@/lib/types'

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
  // The first round waits for Start; "Play again" and practice rounds after it go straight in.
  const [started, setStarted] = useState(false)
  const [helping, setHelping] = useState(false)
  const closeHelp = useCallback(() => setHelping(false), [])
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
  // Why the game can't go on (the teacher deleted it, or removed the student), once the server
  // says the play is gone.
  const [gone, setGone] = useState<string | null>(null)
  const onFailure = useCallback(
    (error: unknown) => {
      if (isPlayGone(error)) void play.whyGone?.().then((why) => why && setGone(why))
    },
    [play],
  )
  const tally = useAnswerTally(play, shuffle, onFailure)
  // Exit after answering asks first, then finishes the play so it counts.
  const [leaving, setLeaving] = useState<'asking' | 'saving' | null>(null)
  const [leaveError, setLeaveError] = useState<string | null>(null)
  const { readAloud, onQuestionShown, toggleReadAloud } = useReadAloud(readAloudSupport)
  const onQuestionTimed = useCallback(
    (questionId: string, round: number) => play.questionStarted?.(questionId, round),
    [play],
  )
  const [progress, setProgress] = useState<ScoreUpdate | null>(null)
  const [best, setBest] = useState(previousBest)
  // Fixed for each round: the caller's best changes once this play is saved, and passing
  // that straight through would restart the game under the end screen.
  const [roundBest, setRoundBest] = useState(bestPoints)

  useEffect(() => {
    if (started) play.begin()
  }, [play, started])
  // Keyboard focus starts in the game (Tab then reaches its buttons, not the page behind), unless
  // something in it already took it: Start, then the Quiz's first answer.
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!dialog.current?.contains(document.activeElement)) dialog.current?.focus()
  }, [started])
  const { result, save, final, showEnd, finish, handleComplete, ...end } = useRoundFinish(
    play,
    round,
    onSaved,
    onFailure,
  )

  function requestClose() {
    // Nothing answered yet (or a preview, or a finished round): nothing to count, just go.
    if (started && !result && play.saves && tally.answered > 0) setLeaving('asking')
    else onClose()
  }

  function leave() {
    setLeaving('saving')
    setLeaveError(null)
    play.finish().then(
      () => {
        onSaved?.()
        onClose()
      },
      (error: unknown) => {
        setLeaving('asking')
        if (isPlayGone(error)) onFailure(error)
        else setLeaveError(errorMessage(error))
      },
    )
  }
  // Counts toward the student's plays (and tries); practice rounds don't.
  const counted = play.saves && !play.practice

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
    end.reset()
    setSetup(makeSetup(onlyIds))
    tally.reset()
    setProgress(null)
    setRound((r) => r + 1)
  }

  const questions = shuffle.questionSet.questions
  const total = questions.length
  const runner = template === 'reef-runner'
  const facts = gameFacts({
    questions: total,
    timeLimitSeconds: runner ? null : timeLimitSeconds,
    speedBonus,
    lives: runner ? lives : null,
    endless: runner && endless,
  })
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
        missedPrompts: missedPrompts(questions, tally.missed),
        points: showPoints ? (final.points ?? tally.points) : undefined,
      },
      play.saves && best
        ? { stars: final.previousBestStars ?? 0, score: best.score, points: best.points }
        : null,
      showCoins ? final.coinsAwarded : null,
    )

  return (
    <div
      ref={dialog}
      className="game-player"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
    >
      <GamePlayerBar
        title={title}
        preview={!play.saves}
        progress={progress}
        total={total}
        showPoints={showPoints}
        points={tally.points}
        streak={tally.streak}
        readAloud={readAloud}
        onToggleReadAloud={toggleReadAloud}
        onHelp={started && !result ? () => setHelping(true) : null}
        onClose={requestClose}
      />

      <div className="game-player-stage">
        {!started ? (
          <GameStart
            title={title}
            info={info}
            facts={facts}
            practice={play.practice === true}
            onStart={() => setStarted(true)}
          />
        ) : (
          <GameStage
            paused={helping || leaving !== null || gone !== null}
            round={round}
            template={template}
            questionSet={shuffle.questionSet}
            timeLimitSeconds={timeLimitSeconds}
            speedBonus={speedBonus}
            lives={lives}
            endless={endless}
            bestPoints={play.practice ? null : roundBest}
            cosmetics={cosmetics}
            onAnswer={tally.onAnswer}
            onScoreChange={setProgress}
            onComplete={handleComplete}
            onQuestionShown={onQuestionShown}
            onQuestionTimed={onQuestionTimed}
          />
        )}
        {helping && (
          <HowToPlay
            info={info}
            facts={facts}
            note={
              speedBonus && play.saves
                ? 'The game waits for you, but the speed bonus for this question keeps ticking down.'
                : 'The game waits for you.'
            }
            onClose={closeHelp}
          />
        )}
        {leaving && !gone && (
          <GameNotice
            title={counted ? 'Leave the game?' : 'Leave practice?'}
            onCancel={() => leaving === 'asking' && setLeaving(null)}
            actions={
              <>
                <button
                  type="button"
                  className="button button--primary"
                  autoFocus
                  disabled={leaving === 'saving'}
                  onClick={() => setLeaving(null)}
                >
                  Keep playing
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={leaving === 'saving'}
                  onClick={leave}
                >
                  {leaving === 'saving' ? 'Saving…' : counted ? 'Leave and count it' : 'Leave'}
                </button>
                {leaveError && (
                  <button type="button" className="button button--ghost" onClick={onClose}>
                    Leave without saving
                  </button>
                )}
              </>
            }
          >
            <p>
              {counted
                ? `You've answered ${tally.answered} ${tally.answered === 1 ? 'question' : 'questions'}. Leaving now counts as one of your plays: you keep what you got right, and the questions you didn't answer count as missed.`
                : 'Your answers so far are kept.'}
            </p>
            {leaveError && (
              <p className="form-error" role="alert">
                Couldn't save: {leaveError}
              </p>
            )}
          </GameNotice>
        )}
        {gone && (
          <GameNotice
            title="This game stopped"
            onCancel={onClose}
            actions={
              <button type="button" className="button button--primary" autoFocus onClick={onClose}>
                Back to my classes
              </button>
            }
          >
            <p>{gone}</p>
          </GameNotice>
        )}
        {result && showEnd && !gone && (
          <EndScreen
            model={save.status === 'error' ? null : model}
            saveError={save.status === 'error' ? save.message : null}
            onRetrySave={finish}
            missedCount={tally.missed.length}
            explanations={missedExplanations(questions, tally.missed, tally.explanations)}
            onPractice={() => startRound(tally.missed)}
            onPlayAgain={() => startRound()}
            playAgainLock={play.practice ? null : playAgainLock}
            onDone={onClose}
          />
        )}
      </div>

      <footer className="game-player-footer" aria-live="polite">
        <span>
          {tally.offline
            ? "No internet right now. Your answer will send as soon as you're back online."
            : result || !started
              ? ''
              : info.howToPlay}
        </span>
      </footer>
    </div>
  )
}
