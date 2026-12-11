import { ClassReef } from '@/app/components/ClassReef'
import { PlayCard } from '@/app/components/student/PlayCard'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import type { ClassRow } from '@/lib/classes'
import type { GameInstance } from '@/lib/games'

/** The class being shown: its reef (when on) and its games. */
export function StudentClass({
  klass,
  hideTitle,
  data,
  opening,
  onPlay,
  onLeaderboard,
}: {
  klass: ClassRow
  /** With class tabs, the tab names the class. */
  hideTitle: boolean
  data: StudentGames
  opening: string | null
  onPlay: (game: GameInstance, practiceIds?: string[]) => void
  onLeaderboard: (game: GameInstance) => void
}) {
  const classGames = data.allGames.filter((g) => g.class_id === klass.id)
  return (
    <section className="student-class">
      <h2 className={hideTitle ? 'visually-hidden' : 'section-title'}>{klass.name}</h2>
      {klass.reef_enabled && (
        <ClassReef
          classId={klass.id}
          className={klass.name}
          audience="student"
          canShop={klass.rewards_enabled}
          goal={{
            stars: klass.reef_goal_stars,
            reward: klass.reef_goal_reward,
            by: klass.reef_goal_by,
          }}
          refreshKey={data.sessions.data?.length ?? 0}
        />
      )}
      {classGames.length === 0 ? (
        <p className="empty-state">No games yet. Check back soon!</p>
      ) : (
        <ul className="play-grid" data-tour="games">
          {classGames.map((game) => (
            <PlayCard
              key={game.id}
              game={game}
              best={data.bestScore(game.id)}
              bestPoints={data.bestPoints(game.id)}
              lock={data.lockOf(game)}
              missed={data.missedIn(game.id)}
              showLeaderboard={klass.leaderboard_enabled}
              opening={opening}
              onPlay={(practiceIds) => onPlay(game, practiceIds)}
              onLeaderboard={() => onLeaderboard(game)}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
