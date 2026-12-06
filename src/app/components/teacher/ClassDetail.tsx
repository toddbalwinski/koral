import { useState } from 'react'
import { ClassReef } from '@/app/components/ClassReef'
import { GamesPanel } from '@/app/components/teacher/GamesPanel'
import { InsightsPanel } from '@/app/components/teacher/InsightsPanel'
import { StudentProfile } from '@/app/components/teacher/StudentProfile'
import { StudentsPanel } from '@/app/components/teacher/StudentsPanel'
import { useAsync } from '@/app/hooks/useAsync'
import { navigate } from '@/app/router'
import {
  listClassStudents,
  refreshJoinCode,
  setJoinLocked,
  setLeaderboard,
  setReefEnabled,
  setRewards,
} from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { classFinding } from '@/lib/classSummary'
import { errorMessage } from '@/lib/errors'
import { listPlaySessions, listTeacherGames } from '@/lib/games'
import { averagePercent } from '@/lib/results'
import type { GradeLevel } from '@/lib/types'

export type Tab = 'games' | 'students' | 'insights'

export function ClassDetail({
  classRow,
  tab,
  resultsGameId,
  studentId,
}: {
  classRow: ClassRow
  /** From the URL: /classes/<class> or /classes/<class>/students. */
  tab: Tab
  /** From the URL: /classes/<class>/games/<game>/results. */
  resultsGameId: string | null
  /** From the URL: /classes/<class>/students/<student>. */
  studentId: string | null
}) {
  const classPath = `/classes/${classRow.id}`
  const [copied, setCopied] = useState(false)
  // The join code changes only when the teacher asks (it's usually posted somewhere, like Google
  // Classroom), and joining can be closed without changing it.
  const [code, setCode] = useState(classRow.join_code)
  const [joinLocked, setJoinLockedOn] = useState(classRow.join_locked)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [leaderboard, setLeaderboardOn] = useState(classRow.leaderboard_enabled)
  const [boardError, setBoardError] = useState<string | null>(null)
  const [rewards, setRewardsOn] = useState(classRow.rewards_enabled)
  const [reef, setReefOn] = useState(classRow.reef_enabled)

  const games = useAsync(() => listTeacherGames(classRow.id), [classRow.id])
  const students = useAsync(() => listClassStudents(classRow.id), [classRow.id])
  const gameIds = (games.data ?? []).map((g) => g.id)
  const sessions = useAsync(() => listPlaySessions(gameIds), [gameIds.join(',')])

  async function copyCode() {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  async function newCode() {
    const ok = window.confirm(
      'Make a new class code? Students already in the class stay. Anyone joining from now on needs the new code, so update it wherever you posted the old one.',
    )
    if (!ok) return
    setCodeError(null)
    try {
      setCode(await refreshJoinCode(classRow.id))
    } catch (err) {
      setCodeError(errorMessage(err))
    }
  }

  async function toggleJoining(locked: boolean) {
    setJoinLockedOn(locked)
    setCodeError(null)
    try {
      await setJoinLocked(classRow.id, locked)
    } catch (err) {
      setJoinLockedOn(!locked)
      setCodeError(errorMessage(err))
    }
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

  async function toggleReef(enabled: boolean) {
    setReefOn(enabled)
    setBoardError(null)
    try {
      await setReefEnabled(classRow.id, enabled)
    } catch (err) {
      setReefOn(!enabled)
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
  const plays = sessions.data ?? []
  const average = averagePercent(plays)

  return (
    <div className="column class-detail">
      <header className="title-row">
        <h1 className="greeting">{classRow.name}</h1>
        <p className="lede" data-tour="class-summary">
          Grade {classRow.grade_level}
          {games.data && students.data && sessions.data && (
            <>
              {' · '}
              {classFinding(
                code,
                students.data.map((s) => s.studentId),
                games.data,
                plays,
              )}
            </>
          )}
        </p>
      </header>

      <dl className="tiles">
        <div className="tile tile--code" data-tour="join-code">
          <dt>Class code</dt>
          <dd className="tile-value join-code-value">{code}</dd>
          {joinLocked && <dd className="tile-note">Closed to new students</dd>}
          <dd className="join-code-actions">
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => void copyCode()}
            >
              {copied ? 'Copied' : 'Copy code'}
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => void newCode()}
            >
              New code
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              aria-pressed={joinLocked}
              onClick={() => void toggleJoining(!joinLocked)}
            >
              {joinLocked ? 'Reopen joining' : 'Close joining'}
            </button>
          </dd>
          {codeError && (
            <dd className="form-error" role="alert">
              {codeError}
            </dd>
          )}
        </div>
        <div className="tile">
          <dt>Students</dt>
          <dd className="tile-value num">{students.data ? students.data.length : '—'}</dd>
          <dd className="tile-note">Joined with the code</dd>
        </div>
        <div className="tile">
          <dt>Plays</dt>
          <dd className="tile-value num">{sessions.data ? plays.length : '—'}</dd>
          <dd className="tile-note">Finished, practice not counted</dd>
        </div>
        <div className="tile">
          <dt>Class average</dt>
          <dd className="tile-value num">
            {average === null ? <span className="dash">—</span> : `${average}%`}
          </dd>
          <dd className="tile-note">
            {average === null ? 'No plays yet' : `Right answers across ${plays.length} plays`}
          </dd>
        </div>
      </dl>

      <div className="setting-row" data-tour="class-settings">
        <label className="switch-field">
          <input
            type="checkbox"
            role="switch"
            checked={leaderboard}
            onChange={(e) => void toggleLeaderboard(e.target.checked)}
          />
          <span>
            Top-scores leaderboard
            <small> Students see first names and last initials only.</small>
          </span>
        </label>
        <label className="switch-field">
          <input
            type="checkbox"
            role="switch"
            checked={rewards}
            onChange={(e) => void toggleRewards(e.target.checked)}
          />
          <span>
            Coins and the shop
            <small>
              {' '}
              Students earn coins for first-time right answers and spend them on looks for the
              games.
            </small>
          </span>
        </label>
        <label className="switch-field">
          <input
            type="checkbox"
            role="switch"
            checked={reef}
            onChange={(e) => void toggleReef(e.target.checked)}
          />
          <span>
            Class reef
            <small>
              {' '}
              A shared reef on everyone's home page: class stars unlock things, students spend coins
              to add them.
            </small>
          </span>
        </label>
      </div>
      {boardError && (
        <p className="form-error" role="alert">
          {boardError}
        </p>
      )}

      <div className="tabs" role="tablist" data-tour="class-tabs">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'games'}
          className="tab"
          onClick={() => navigate(classPath)}
        >
          Games {games.data && <span className="tab-count num">{games.data.length}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'students'}
          className="tab"
          onClick={() => navigate(`${classPath}/students`)}
        >
          Students {students.data && <span className="tab-count num">{students.data.length}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'insights'}
          className="tab"
          onClick={() => navigate(`${classPath}/insights`)}
        >
          Insights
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
            sessions={plays}
            onChanged={refreshGames}
            resultsGameId={resultsGameId}
          />
        ) : (
          <p className="muted">Loading games…</p>
        )
      ) : tab === 'insights' ? (
        games.data && students.data && sessions.data ? (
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
            students={students.data}
            games={games.data}
            plays={plays}
          />
        ) : (
          <p className="muted">Loading insights…</p>
        )
      ) : studentId ? (
        games.data && students.data && sessions.data ? (
          (() => {
            const student = students.data.find((s) => s.studentId === studentId)
            return student ? (
              <StudentProfile
                key={student.studentId}
                classId={classRow.id}
                student={student}
                games={games.data}
                plays={plays}
              />
            ) : (
              <p className="empty-state">That student isn't in this class.</p>
            )
          })()
        ) : (
          <p className="muted">Loading student…</p>
        )
      ) : students.data ? (
        <StudentsPanel
          classId={classRow.id}
          className={classRow.name}
          joinCode={code}
          students={students.data}
          games={games.data ?? []}
          sessions={plays}
          onChanged={students.reload}
        />
      ) : (
        <p className="muted">Loading students…</p>
      )}
    </div>
  )
}
