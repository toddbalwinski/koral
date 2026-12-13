import type { ComponentProps } from 'react'
import { ClassReef } from '@/app/components/ClassReef'
import type { Tab } from '@/app/components/teacher/ClassDetail'
import { ClassSettings } from '@/app/components/teacher/ClassSettings'
import { GamesPanel } from '@/app/components/teacher/GamesPanel'
import { InsightsPanel } from '@/app/components/teacher/InsightsPanel'
import { StudentProfile } from '@/app/components/teacher/StudentProfile'
import { StudentsPanel } from '@/app/components/teacher/StudentsPanel'
import { navigate } from '@/app/router'
import type { ClassRow, ClassStudent } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import type { GameFolder } from '@/lib/folders'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import type { GradeLevel } from '@/lib/types'

/** The class's on/off settings, as the class page holds them. */
type ClassSwitches = Omit<ComponentProps<typeof ClassSettings>, 'classRow' | 'onChanged'>

/** The open tab: games (or one game's results), insights, the reef, settings, one student, or the roster. */
export function ClassTabContent({
  classRow,
  tab,
  resultsGameId,
  studentId,
  error,
  games,
  folders,
  students,
  sessions,
  plays,
  exploreReef,
  switches,
  joinCode,
  onGamesChanged,
  onFoldersChanged,
  onStudentsChanged,
  onClassChanged,
}: {
  classRow: ClassRow
  tab: Tab
  resultsGameId: string | null
  studentId: string | null
  error: unknown
  /** Each undefined while loading. */
  games: ClassGame[] | undefined
  folders: readonly GameFolder[]
  students: ClassStudent[] | undefined
  sessions: FinishedPlay[] | undefined
  /** Finished plays, or none while loading. */
  plays: FinishedPlay[]
  exploreReef: boolean
  switches: ClassSwitches
  joinCode: string
  onGamesChanged: () => void
  onFoldersChanged: () => void
  onStudentsChanged: () => void
  onClassChanged: () => void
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
            folders={folders}
            students={students ?? []}
            sessions={plays}
            onChanged={onGamesChanged}
            onFoldersChanged={onFoldersChanged}
            resultsGameId={resultsGameId}
          />
        ) : (
          <p className="muted">Loading games…</p>
        )
      ) : tab === 'insights' ? (
        games && students && sessions ? (
          <InsightsPanel classId={classRow.id} students={students} games={games} plays={plays} />
        ) : (
          <p className="muted">Loading insights…</p>
        )
      ) : tab === 'reef' ? (
        switches.reef ? (
          <ClassReef
            classId={classRow.id}
            className={classRow.name}
            audience="teacher"
            startExploring={exploreReef}
            onExploreEnd={() => {
              if (exploreReef) navigate(`/classes/${classRow.id}/reef`, { replace: true })
            }}
            settings={{ paused: classRow.reef_paused, nameTags: classRow.reef_name_tags }}
            goal={{
              stars: classRow.reef_goal_stars,
              reward: classRow.reef_goal_reward,
              by: classRow.reef_goal_by,
            }}
          />
        ) : (
          <div className="empty-state">
            <p>
              The class reef is off. Turned on, the class grows it together: stars from games unlock
              things, and students spend their coins to add them.
            </p>
            <button
              type="button"
              className="button button--primary"
              onClick={() => void switches.onReef(true)}
            >
              Turn on the class reef
            </button>
          </div>
        )
      ) : tab === 'settings' ? (
        <ClassSettings classRow={classRow} onChanged={onClassChanged} {...switches} />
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
