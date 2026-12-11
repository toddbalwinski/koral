import { useState } from 'react'
import { Avatar } from '@/app/components/GameCover'
import { Link } from '@/app/components/Link'
import { ProfileGames } from '@/app/components/teacher/ProfileGames'
import {
  PracticeSection,
  ScoresSection,
  StrengthsSection,
  WorkSection,
} from '@/app/components/teacher/ProfileSections'
import { ProfileTiles } from '@/app/components/teacher/ProfileTiles'
import { useStudentProfile } from '@/app/hooks/useStudentProfile'
import type { ClassStudent } from '@/lib/classes'
import { formatShortDate } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import type { ClassGame, FinishedPlay } from '@/lib/games'

type StudentProfileProps = {
  classId: string
  student: ClassStudent
  games: ClassGame[]
  /** The class's finished plays; this student's are picked out. */
  plays: FinishedPlay[]
}

/** One student: how they're doing, every game, and the questions they find hard or easy. */
export function StudentProfile({
  classId,
  student,
  games: classGames,
  plays,
}: StudentProfileProps) {
  const data = useStudentProfile(classId, student, classGames, plays)
  const { games, own, progress, last } = data
  // The game whose attempts are open, if any.
  const [historyGame, setHistoryGame] = useState<string | null>(null)

  return (
    <div className="panel profile">
      <Link to={`/classes/${classId}/students`} className="back-link">
        ← All students
      </Link>
      <header className="profile-head">
        <Avatar id={student.studentId} name={student.displayName} />
        <div>
          <h2 className="profile-name">{student.displayName}</h2>
          <p className="muted">
            Joined {formatShortDate(student.joinedAt)}
            {last && ` · Last played ${formatShortDate(last.completed_at)}`}
          </p>
        </div>
      </header>

      <ProfileTiles
        average={data.average}
        plays={own.length}
        gamesPlayed={data.playedGames.size}
        games={games.length}
      />

      {own.length > 0 && <ScoresSection data={data} name={student.displayName} />}

      <ProfileGames
        games={games}
        own={own}
        studentId={student.studentId}
        progress={progress.data}
        progressError={progress.error ? errorMessage(progress.error) : undefined}
        historyGame={historyGame}
        onHistory={setHistoryGame}
      />

      <PracticeSection data={data} />
      <WorkSection data={data} />
      <StrengthsSection data={data} />
    </div>
  )
}
