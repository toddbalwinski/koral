import { useState } from 'react'
import { GamesPanel } from '@/app/components/teacher/GamesPanel'
import { StudentsPanel } from '@/app/components/teacher/StudentsPanel'
import { useAsync } from '@/app/hooks/useAsync'
import { listClassStudents, setLeaderboard, setRewards } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { listPlaySessions, listTeacherGames } from '@/lib/games'
import type { GradeLevel } from '@/lib/types'

type Tab = 'games' | 'students'

export function ClassDetail({ classRow }: { classRow: ClassRow }) {
  const [tab, setTab] = useState<Tab>('games')
  const [copied, setCopied] = useState(false)
  const [leaderboard, setLeaderboardOn] = useState(classRow.leaderboard_enabled)
  const [boardError, setBoardError] = useState<string | null>(null)
  const [rewards, setRewardsOn] = useState(classRow.rewards_enabled)

  const games = useAsync(() => listTeacherGames(classRow.id), [classRow.id])
  const students = useAsync(() => listClassStudents(classRow.id), [classRow.id])
  const gameIds = (games.data ?? []).map((g) => g.id)
  const sessions = useAsync(() => listPlaySessions(gameIds), [gameIds.join(',')])

  async function copyCode() {
    await navigator.clipboard.writeText(classRow.join_code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  async function toggleLeaderboard(enabled: boolean) {
    setLeaderboardOn(enabled)
    setBoardError(null)
    try {
      await setLeaderboard(classRow.id, enabled)
    } catch (err) {
      setLeaderboardOn(!enabled)
      setBoardError(errorMessage(err))
    }
  }

  async function toggleRewards(enabled: boolean) {
    setRewardsOn(enabled)
    setBoardError(null)
    try {
      await setRewards(classRow.id, enabled)
    } catch (err) {
      setRewardsOn(!enabled)
      setBoardError(errorMessage(err))
    }
  }

  function refreshGames() {
    games.reload()
    sessions.reload()
  }

  const error = games.error ?? students.error ?? sessions.error

  return (
    <div className="class-detail">
      <div className="class-detail-head">
        <div>
          <h2>{classRow.name}</h2>
          <p className="muted">Grade {classRow.grade_level}</p>
        </div>
        <div className="join-code">
          <span className="join-code-label">Class code</span>
          <span className="join-code-value">{classRow.join_code}</span>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => void copyCode()}
          >
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>

      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={leaderboard}
          onChange={(e) => void toggleLeaderboard(e.target.checked)}
        />
        <span>Show a top-scores leaderboard to students (first name and last initial)</span>
      </label>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={rewards}
          onChange={(e) => void toggleRewards(e.target.checked)}
        />
        <span>
          Coins and the shop: students earn coins for questions they get right for the first time
          and spend them on looks for the games
        </span>
      </label>
      {boardError && (
        <p className="form-error" role="alert">
          {boardError}
        </p>
      )}

      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'games'}
          className="tab"
          onClick={() => setTab('games')}
        >
          Games {games.data && <span className="tab-count">{games.data.length}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'students'}
          className="tab"
          onClick={() => setTab('students')}
        >
          Students {students.data && <span className="tab-count">{students.data.length}</span>}
        </button>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {errorMessage(error)}
        </p>
      ) : tab === 'games' ? (
        games.data ? (
          <GamesPanel
            classId={classRow.id}
            gradeLevel={classRow.grade_level as GradeLevel}
            games={games.data}
            students={students.data ?? []}
            sessions={sessions.data ?? []}
            onChanged={refreshGames}
          />
        ) : (
          <p className="muted">Loading games…</p>
        )
      ) : students.data ? (
        <StudentsPanel
          classId={classRow.id}
          joinCode={classRow.join_code}
          students={students.data}
          games={games.data ?? []}
          sessions={sessions.data ?? []}
          onChanged={students.reload}
        />
      ) : (
        <p className="muted">Loading students…</p>
      )}
    </div>
  )
}
