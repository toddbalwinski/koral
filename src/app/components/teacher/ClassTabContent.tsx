import { ClassReef } from '@/app/components/ClassReef'
import type { Tab } from '@/app/components/teacher/ClassDetail'
import { GamesPanel } from '@/app/components/teacher/GamesPanel'
import { InsightsPanel } from '@/app/components/teacher/InsightsPanel'
import { StudentProfile } from '@/app/components/teacher/StudentProfile'
import { StudentsPanel } from '@/app/components/teacher/StudentsPanel'
import type { ClassRow, ClassStudent } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import type { GradeLevel } from '@/lib/types'

/** The open tab: games (or one game's results), insights, one student, or the roster. */
export function ClassTabContent({
  classRow,
  tab,
  resultsGameId,
  studentId,
  error,
  games,
  students,
  sessions,
  plays,
  reef,
  joinCode,
  onGamesChanged,
  onStudentsChanged,
}: {
  classRow: ClassRow
  tab: Tab
  resultsGameId: string | null
  studentId: string | null
  error: unknown
  /** Each undefined while loading. */
  games: ClassGame[] | undefined
  students: ClassStudent[] | undefined
  sessions: FinishedPlay[] | undefined
  /** Finished plays, or none while loading. */
  plays: FinishedPlay[]
  reef: boolean
  joinCode: string
  onGamesChanged: () => void
  onStudentsChanged: () => void
}) {
  return (
    <>
      {error ? (
        <p className="form-error" role="alert">
          {errorMessage(error)}
        </p>
      ) : tab === 'games' ? (
        games ? (
          <GamesPanel
            classId={classRow.id}
            gradeLevel={classRow.grade_level as GradeLevel}
            games={games}
            students={students ?? []}
            sessions={plays}
            onChanged={onGamesChanged}
            resultsGameId={resultsGameId}
          />
        ) : (
          <p className="muted">Loading games…</p>
        )
      ) : tab === 'insights' ? (
        games && students && sessions ? (
          <InsightsPanel
            classId={classRow.id}
            reef={
              reef ? (
                <ClassReef
                  classId={classRow.id}
                  className={classRow.name}
                  audience="teacher"
                  settings={{ paused: classRow.reef_paused, nameTags: classRow.reef_name_tags }}
                  goal={{
                    stars: classRow.reef_goal_stars,
                    reward: classRow.reef_goal_reward,
                    by: classRow.reef_goal_by,
                  }}
                />
              ) : null
            }
            students={students}
            games={games}
            plays={plays}
          />
        ) : (
          <p className="muted">Loading insights…</p>
        )
      ) : studentId ? (
        games && students && sessions ? (
          (() => {
            const student = students.find((s) => s.studentId === studentId)
            return student ? (
              <StudentProfile
                key={student.studentId}
                classId={classRow.id}
                student={student}
                games={games}
                plays={plays}
              />
            ) : (
              <p className="empty-state">That student isn't in this class.</p>
            )
          })()
        ) : (
          <p className="muted">Loading student…</p>
        )
      ) : students ? (
        <StudentsPanel
          classId={classRow.id}
          className={classRow.name}
          joinCode={joinCode}
          students={students}
          games={games ?? []}
          sessions={plays}
          onChanged={onStudentsChanged}
        />
      ) : (
        <p className="muted">Loading students…</p>
      )}
    </>
  )
}
