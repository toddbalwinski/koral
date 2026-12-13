import { useState } from 'react'
import { ClassStatTiles } from '@/app/components/teacher/ClassStatTiles'
import { ClassTabBar } from '@/app/components/teacher/ClassTabBar'
import { ClassTabContent } from '@/app/components/teacher/ClassTabContent'
import { JoinCodeTile } from '@/app/components/teacher/JoinCodeTile'
import { useAsync } from '@/app/hooks/useAsync'
import { useJoinCode } from '@/app/hooks/useJoinCode'
import { useOptimisticToggle } from '@/app/hooks/useOptimisticToggle'
import { listClassStudents, setLeaderboard, setReefEnabled, setRewards } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { classFinding } from '@/lib/classSummary'
import { listFolders } from '@/lib/folders'
import { listPlaySessions, listTeacherGames } from '@/lib/games'
import { averagePercent } from '@/lib/results'

export type Tab = 'games' | 'students' | 'insights' | 'reef' | 'settings'

export function ClassDetail({
  classRow,
  tab,
  resultsGameId,
  studentId,
  exploreReef,
  onClassChanged,
}: {
  classRow: ClassRow
  /** From the URL: /classes/<class> or /classes/<class>/<tab>. */
  tab: Tab
  /** From the URL: /classes/<class>/games/<game>/results. */
  resultsGameId: string | null
  /** From the URL: /classes/<class>/students/<student>. */
  studentId: string | null
  /** From the URL: /classes/<class>/reef/explore, the reef world open at once. */
  exploreReef: boolean
  /** The class was renamed or its grade changed. */
  onClassChanged: () => void
}) {
  const classPath = `/classes/${classRow.id}`
  const join = useJoinCode(classRow)
  const [boardError, setBoardError] = useState<string | null>(null)
  const [leaderboard, toggleLeaderboard] = useOptimisticToggle(
    classRow.leaderboard_enabled,
    (on) => setLeaderboard(classRow.id, on),
    setBoardError,
  )
  const [rewards, toggleRewards] = useOptimisticToggle(
    classRow.rewards_enabled,
    (on) => setRewards(classRow.id, on),
    setBoardError,
  )
  const [reef, toggleReef] = useOptimisticToggle(
    classRow.reef_enabled,
    (on) => setReefEnabled(classRow.id, on),
    setBoardError,
  )

  const games = useAsync(() => listTeacherGames(classRow.id), [classRow.id])
  const folders = useAsync(() => listFolders([classRow.id]), [classRow.id])
  const students = useAsync(() => listClassStudents(classRow.id), [classRow.id])
  const gameIds = (games.data ?? []).map((g) => g.id)
  const sessions = useAsync(() => listPlaySessions(gameIds), [gameIds.join(',')])

  function refreshGames() {
    games.reload()
    sessions.reload()
  }

  const active = games.data?.filter((g) => !g.archived_at)
  const error = games.error ?? folders.error ?? students.error ?? sessions.error
  const plays = sessions.data ?? []
  const average = averagePercent(plays)

  return (
    <div className="column class-detail">
      <header className="title-row">
        <h1 className="greeting">{classRow.name}</h1>
        <p className="lede" data-tour="class-summary">
          Grade {classRow.grade_level}
          {active && students.data && sessions.data && (
            <>
              {' · '}
              {classFinding(
                join.code,
                students.data.map((s) => s.studentId),
                active,
                plays,
              )}
            </>
          )}
        </p>
      </header>

      <dl className="tiles">
        <JoinCodeTile join={join} />
        <ClassStatTiles
          studentCount={students.data ? students.data.length : null}
          playCount={sessions.data ? plays.length : null}
          average={average}
        />
      </dl>

      {boardError && (
        <p className="form-error" role="alert">
          {boardError}
        </p>
      )}

      <ClassTabBar
        tab={tab}
        classPath={classPath}
        gameCount={active ? active.length : null}
        studentCount={students.data ? students.data.length : null}
      />

      <ClassTabContent
        classRow={classRow}
        tab={tab}
        resultsGameId={resultsGameId}
        studentId={studentId}
        error={error}
        games={games.data}
        folders={folders.data ?? []}
        students={students.data}
        sessions={sessions.data}
        plays={plays}
        exploreReef={exploreReef}
        switches={{
          leaderboard,
          rewards,
          reef,
          onLeaderboard: toggleLeaderboard,
          onRewards: toggleRewards,
          onReef: toggleReef,
        }}
        joinCode={join.code}
        onGamesChanged={refreshGames}
        onFoldersChanged={folders.reload}
        onClassChanged={onClassChanged}
        onStudentsChanged={students.reload}
      />
    </div>
  )
}
