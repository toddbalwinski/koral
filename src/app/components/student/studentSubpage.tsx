import { AppHeader } from '@/app/components/AppHeader'
import { Link } from '@/app/components/Link'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import { ProgressPage } from '@/app/pages/ProgressPage'
import { ReefPage } from '@/app/pages/ReefPage'
import { StudyPage } from '@/app/pages/StudyPage'
import { match } from '@/app/router'
import type { Profile } from '@/lib/profiles'

/**
 * The pages under the student home that share its header and data: a class's reef shop
 * (/reef/<class>), My progress (/progress) and studying a game (/study/<game>). Null on home.
 * Called as a function, not rendered as a component, so these pages mount exactly as before.
 */
export function renderStudentSubpage({
  path,
  profile,
  data,
}: {
  path: string
  profile: Profile
  data: StudentGames
}) {
  const reefClassId = match('/reef/:classId', path)?.classId
  if (reefClassId) {
    const reefClass = data.classList.find((c) => c.id === reefClassId)
    return (
      <div className="app-shell">
        <AppHeader profile={profile} />
        {reefClass && reefClass.reef_enabled && reefClass.rewards_enabled ? (
          <ReefPage
            key={reefClass.id}
            classId={reefClass.id}
            className={reefClass.name}
            paused={reefClass.reef_paused}
            nameTags={reefClass.reef_name_tags}
          />
        ) : (
          <main className="main">
            <p className="muted">
              {data.classes.loading ? 'Loading…' : "This class's reef shop isn't open."}{' '}
              <Link to="/">Back home</Link>
            </p>
          </main>
        )}
      </div>
    )
  }

  const studyGameId = match('/study/:gameId', path)?.gameId
  if (path !== '/progress' && !studyGameId) return null
  return (
    <div className="app-shell">
      <AppHeader profile={profile} />
      {studyGameId ? (
        <StudyPage game={data.allGames.find((g) => g.id === studyGameId)} />
      ) : (
        <ProgressPage
          games={data.allGames}
          plays={data.sessions.data ?? []}
          practiceRounds={data.practice.data?.length ?? 0}
          bestStreak={data.days.best}
        />
      )}
    </div>
  )
}
