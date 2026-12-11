import { LazyGamePlayer } from '@/app/components/LazyGamePlayer'
import type { OpenGame } from '@/app/hooks/useGameLauncher'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import { studentRound } from '@/lib/play'

/** The open game, played over the home page; a finished play reloads plays and coins. */
export function OpenGamePlayer({
  playing,
  data,
  onClose,
}: {
  playing: OpenGame
  data: StudentGames
  onClose: () => void
}) {
  return (
    <LazyGamePlayer
      title={playing.game.title}
      template={playing.game.template}
      questionSet={playing.game.questionSet}
      shuffleQuestions={playing.game.shuffleQuestions}
      shuffleChoices={playing.game.shuffleChoices}
      speedBonus={playing.game.speedBonus}
      timeLimitSeconds={playing.game.timeLimitSeconds}
      lives={playing.game.lives}
      endless={playing.game.endless}
      bestPoints={playing.bestPoints}
      previousBest={playing.previousBest}
      cosmetics={playing.cosmetics}
      readAloudSupport={playing.game.readAloud}
      showCoins={playing.showCoins}
      newRound={(onlyIds) => studentRound(playing.gameId, onlyIds, { review: playing.review })}
      practiceIds={playing.practiceIds}
      playAgainLock={data.lockOfId(playing.gameId)}
      onSaved={() => {
        data.sessions.reload()
        data.practice.reload()
        data.mine.reload()
      }}
      onClose={onClose}
    />
  )
}
