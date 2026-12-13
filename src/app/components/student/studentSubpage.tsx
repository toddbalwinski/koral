import { Link } from '@/app/components/Link'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import { ProgressPage } from '@/app/pages/ProgressPage'
import { ReefPage } from '@/app/pages/ReefPage'
import { StudentSettings } from '@/app/pages/StudentSettings'
import { StudyPage } from '@/app/pages/StudyPage'
import { match } from '@/app/router'
import type { Profile } from '@/lib/profiles'

/**
 * The pages under the student home that share its header and data: a class's reef shop
 * (/reef/<class>), My progress (/progress, or /progress/<class>), studying a game (/study/<game>)
 * and settings. Null elsewhere. Called as a function, not rendered as a component, so these pages
 * mount directly under the home.
 */
export function renderStudentSubpage({
  path,
  profile,
  data,
  onProfileChange,
  onTour,
}: {
  path: string
  profile: Profile
  data: StudentGames
  onProfileChange: (profile: Profile) => void
  onTour: () => void
}) {
  const reefClassId = match('/reef/:classId', path)?.classId
  if (reefClassId) {
    const reefClass = data.classList.find((c) => c.id === reefClassId)
    return reefClass && reefClass.reef_enabled && reefClass.rewards_enabled ? (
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
    )
  }

  if (path === '/settings')
    return <StudentSettings profile={profile} onProfileChange={onProfileChange} onTour={onTour} />

  const studyGameId = match('/study/:gameId', path)?.gameId
  if (studyGameId) return <StudyPage game={data.allGames.find((g) => g.id === studyGameId)} />

  const progressClassId = match('/progress/:classId', path)?.classId ?? null
  if (path === '/progress' || progressClassId)
    return (
      <ProgressPage
        classes={data.classList}
        classId={progressClassId}
        games={data.allGames}
        plays={data.sessions.data ?? []}
        practiceRounds={data.practice.data?.length ?? 0}
        bestStreak={data.days.best}
      />
    )
  return null
}
