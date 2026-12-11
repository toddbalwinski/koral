import { LazyGamePlayer } from '@/app/components/LazyGamePlayer'
import type { ClassGame } from '@/lib/games'
import { previewRound } from '@/lib/play'
import type { PlayableQuestionSet, QuestionSet } from '@/lib/types'

/** A game being previewed. */
export type Preview = {
  game: ClassGame
  questionSet: QuestionSet
  // Kept in state: a new object each render would restart the game.
  playable: PlayableQuestionSet
}

/** A teacher plays a game as students would; nothing is saved. */
export function GamePreview({ preview, onClose }: { preview: Preview; onClose: () => void }) {
  return (
    <LazyGamePlayer
      title={preview.game.title}
      template={preview.game.template}
      questionSet={preview.playable}
      shuffleQuestions={preview.game.shuffle_questions}
      shuffleChoices={preview.game.shuffle_choices}
      speedBonus={preview.game.speed_bonus}
      timeLimitSeconds={preview.game.time_limit_seconds}
      lives={preview.game.lives}
      endless={preview.game.endless}
      newRound={(onlyIds) =>
        previewRound(
          onlyIds
            ? {
                ...preview.questionSet,
                questions: preview.questionSet.questions.filter((q) => onlyIds.includes(q.id)),
              }
            : preview.questionSet,
          preview.game,
          { practice: onlyIds !== undefined },
        )
      }
      onClose={onClose}
    />
  )
}
