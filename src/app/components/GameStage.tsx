import { lazy, Suspense } from 'react'
import { QuizStage } from '@/app/components/QuizStage'
import type { EquippedCosmetics } from '@/lib/cosmetics'
import { templateFits } from '@/lib/questionSet'
import type {
  AnswerResult,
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

/**
 * The game itself: the Quiz in React, or the arcade game in Phaser when the questions fit it.
 * `round` remounts it for each new round.
 */
export function GameStage({
  paused,
  round,
  template,
  questionSet,
  timeLimitSeconds,
  speedBonus,
  lives,
  endless,
  bestPoints,
  cosmetics,
  onAnswer,
  onScoreChange,
  onComplete,
  onQuestionShown,
  onQuestionTimed,
}: {
  /** How to play is open over it. */
  paused: boolean
  round: number
  template: GameTemplateId
  questionSet: PlayableQuestionSet
  timeLimitSeconds: number | null
  speedBonus: boolean
  lives: number | null
  endless: boolean
  bestPoints: number | null
  cosmetics?: EquippedCosmetics
  onAnswer: (answer: AnswerSubmission) => Promise<AnswerResult>
  onScoreChange: (update: ScoreUpdate) => void
  onComplete: (result: GameResult) => void
  onQuestionShown: (question: { prompt: string; choices: string[] }) => void
  onQuestionTimed: (questionId: string, round: number) => void
}) {
  if (template === 'quiz' || !templateFits(template, questionSet.questions)) {
    return (
      <QuizStage
        key={round}
        paused={paused}
        questionSet={questionSet}
        timeLimitSeconds={timeLimitSeconds}
        onAnswer={onAnswer}
        onScoreChange={onScoreChange}
        onComplete={onComplete}
        onQuestionShown={onQuestionShown}
        onQuestionTimed={onQuestionTimed}
      />
    )
  }
  return (
    <Suspense fallback={<p className="game-player-loading">Loading the game…</p>}>
      <PhaserGame
        key={round}
        paused={paused}
        template={template}
        questionSet={questionSet}
        timeLimitSeconds={timeLimitSeconds}
        speedBonus={speedBonus}
        lives={lives}
        endless={endless}
        bestPoints={bestPoints}
        cosmetics={cosmetics}
        onAnswer={onAnswer}
        onScoreChange={onScoreChange}
        onComplete={onComplete}
        onQuestionShown={onQuestionShown}
        onQuestionTimed={onQuestionTimed}
      />
    </Suspense>
  )
}
