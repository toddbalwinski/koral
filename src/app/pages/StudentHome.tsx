import { useState } from 'react'
import type { FormEvent } from 'react'
import { AppHeader } from '@/app/components/AppHeader'
import { LazyGamePlayer } from '@/app/components/LazyGamePlayer'
import { useAsync } from '@/app/hooks/useAsync'
import { GAME_TEMPLATES } from '@/games/templates'
import { joinClass, listClasses } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { listGamesForClasses, listPlaySessions, savePlaySession } from '@/lib/games'
import type { ClassGame } from '@/lib/games'
import type { Profile } from '@/lib/profiles'
import { parseQuestionSet } from '@/lib/questionSet'
import type { GameResult, QuestionSet } from '@/lib/types'

function JoinClassForm({ onJoined }: { onJoined: (className: string) => void }) {
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      const joined = await joinClass(code)
      setCode('')
      onJoined(joined.name)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="card join-form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Join a class</span>
        <small>Type the code your teacher gave you.</small>
        <div className="join-form-row">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ABC123"
            maxLength={6}
            autoComplete="off"
            spellCheck={false}
            className="join-form-input"
          />
          <button
            type="submit"
            className="button button--primary"
            disabled={pending || code.trim().length < 6}
          >
            {pending ? 'Joining…' : 'Join'}
          </button>
        </div>
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export function StudentHome({ profile }: { profile: Profile }) {
  const classes = useAsync(listClasses, [])
  const classIds = (classes.data ?? []).map((c) => c.id)
  const games = useAsync(() => listGamesForClasses(classIds), [classIds.join(',')])
  const gameIds = (games.data ?? []).map((g) => g.id)
  const sessions = useAsync(() => listPlaySessions(gameIds), [gameIds.join(',')])

  const [joinedMessage, setJoinedMessage] = useState<string | null>(null)
  const [playing, setPlaying] = useState<{ game: ClassGame; questionSet: QuestionSet } | null>(null)
  const [playError, setPlayError] = useState<string | null>(null)

  function play(game: ClassGame) {
    try {
      setPlayError(null)
      setPlaying({ game, questionSet: parseQuestionSet(game.questionSet) })
    } catch {
      setPlayError("Oops! This game isn't ready yet. Tell your teacher.")
    }
  }

  async function handleFinish(game: ClassGame, result: GameResult, startedAt: Date) {
    await savePlaySession({
      gameInstanceId: game.id,
      score: result.score,
      total: result.total,
      startedAt,
    })
    sessions.reload()
  }

  function bestScore(gameId: string) {
    const plays = (sessions.data ?? []).filter((s) => s.game_instance_id === gameId)
    if (plays.length === 0) return null
    return plays.reduce((best, s) => (s.score > best.score ? s : best))
  }

  const error = classes.error ?? games.error

  return (
    <div className="app-shell">
      <AppHeader profile={profile} />
      <main className="student-home">
        <JoinClassForm
          onJoined={(name) => {
            setJoinedMessage(`You joined ${name}! 🎉`)
            classes.reload()
          }}
        />
        {joinedMessage && (
          <p className="success" role="status">
            {joinedMessage}
          </p>
        )}
        {error ? (
          <p className="form-error" role="alert">
            {errorMessage(error)}
          </p>
        ) : null}
        {playError && (
          <p className="form-error" role="alert">
            {playError}
          </p>
        )}

        {classes.loading ? (
          <p className="muted">Loading…</p>
        ) : (classes.data ?? []).length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-icon" aria-hidden="true">
              🐙
            </p>
            <p>Ask your teacher for your class code!</p>
          </div>
        ) : (
          (classes.data ?? []).map((c) => {
            const classGames = (games.data ?? []).filter((g) => g.class_id === c.id)
            return (
              <section key={c.id} className="student-class">
                <h2>{c.name}</h2>
                {classGames.length === 0 ? (
                  <p className="muted">No games yet. Check back soon!</p>
                ) : (
                  <ul className="game-grid">
                    {classGames.map((game) => {
                      const best = bestScore(game.id)
                      return (
                        <li key={game.id}>
                          <button
                            type="button"
                            className="card play-card"
                            onClick={() => play(game)}
                          >
                            <span className="play-card-icon" aria-hidden="true">
                              {GAME_TEMPLATES[game.template].icon}
                            </span>
                            <span className="play-card-title">{game.title}</span>
                            <span className="play-card-best">
                              {best ? `Best: ${best.score} of ${best.total} ⭐` : 'New!'}
                            </span>
                            <span className="button button--primary">Play!</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )
          })
        )}
      </main>

      {playing && (
        <LazyGamePlayer
          title={playing.game.title}
          template={playing.game.template}
          questionSet={playing.questionSet}
          onFinish={(result, startedAt) => handleFinish(playing.game, result, startedAt)}
          onClose={() => setPlaying(null)}
        />
      )}
    </div>
  )
}
