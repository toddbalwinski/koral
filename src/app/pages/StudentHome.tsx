import { useState } from 'react'
import type { FormEvent } from 'react'
import { AppHeader } from '@/app/components/AppHeader'
import { LeaderboardDialog } from '@/app/components/LeaderboardDialog'
import { GameCover, GameShelf } from '@/app/components/GameCover'
import { LazyGamePlayer } from '@/app/components/LazyGamePlayer'
import { useAsync } from '@/app/hooks/useAsync'
import { GAME_TEMPLATES } from '@/games/templates'
import { joinClass, listClasses } from '@/lib/classes'
import { byDueDate, formatShortDate, isPast } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { getGameForPlay, listGamesForClasses, listPlaySessions } from '@/lib/games'
import type { GameInstance, PlayableGame } from '@/lib/games'
import { studentRound } from '@/lib/play'
import type { Profile } from '@/lib/profiles'

function JoinClassForm({
  first,
  onJoined,
}: {
  first: boolean
  onJoined: (className: string) => void
}) {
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
    <form className="panel-tonal join-form" onSubmit={handleSubmit}>
      <h2 className="section-title" id="join-title">
        {first ? 'Join your class' : 'Join another class'}
      </h2>
      <label className="field">
        <span>Class code from your teacher</span>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="ABC123"
          maxLength={6}
          autoComplete="off"
          spellCheck={false}
          className="join-form-input"
        />
      </label>
      <button
        type="submit"
        className="button button--primary"
        disabled={pending || code.trim().length < 6}
      >
        {pending ? 'Joining…' : 'Join class'}
      </button>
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
  const [playing, setPlaying] = useState<{
    gameId: string
    game: PlayableGame
    bestPoints: number
    previousBest: { score: number; points: number } | null
  } | null>(null)
  const [board, setBoard] = useState<GameInstance | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const [playError, setPlayError] = useState<string | null>(null)

  async function play(game: GameInstance) {
    setPlayError(null)
    setOpening(game.id)
    try {
      const playable = await getGameForPlay(game.id)
      const best = bestScore(game.id)
      setPlaying({
        gameId: game.id,
        game: playable,
        bestPoints: bestPoints(game.id),
        previousBest: best ? { score: best.score, points: bestPoints(game.id) } : null,
      })
    } catch {
      setPlayError("Oops! We couldn't open that game. Try again, or tell your teacher.")
    } finally {
      setOpening(null)
    }
  }

  function playsOf(gameId: string) {
    return (sessions.data ?? []).filter((s) => s.game_instance_id === gameId)
  }

  function bestScore(gameId: string) {
    const plays = playsOf(gameId)
    if (plays.length === 0) return null
    return plays.reduce((best, s) => (s.score > best.score ? s : best))
  }

  /** Highest points so far; 0 before a first play (plays from before points count as 0). */
  function bestPoints(gameId: string): number {
    return Math.max(0, ...playsOf(gameId).map((s) => s.points ?? 0))
  }

  const error = classes.error ?? games.error

  const classList = classes.data ?? []
  const allGames = [...(games.data ?? [])].sort(byDueDate)
  const nextGame = allGames.find((g) => !bestScore(g.id))
  const firstName = profile.display_name.split(' ')[0] || 'there'
  const lede = classes.loading
    ? 'Loading your games…'
    : classList.length === 0
      ? 'Type the code your teacher gave you to join your class.'
      : allGames.length === 0
        ? 'No games yet. Your teacher will add some soon.'
        : !nextGame
          ? 'You’ve played every game. Play one again to beat your best.'
          : nextGame.due_at && isPast(nextGame.due_at)
            ? `${nextGame.title} was due ${formatShortDate(nextGame.due_at)}. You can still play it.`
            : nextGame.due_at
              ? `${nextGame.title} is next. It’s due ${formatShortDate(nextGame.due_at)}.`
              : `${nextGame.title} is waiting for you.`

  return (
    <div className="app-shell">
      <AppHeader profile={profile} />
      <main className="column student-home">
        <header className="title-row">
          <h1 className="greeting">Hi, {firstName}</h1>
          <p className="lede">{lede}</p>
        </header>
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

        <div className="student-grid">
          <div className="student-classes">
            {!classes.loading && classList.length === 0 && (
              <section className="panel-tonal first-run-steps" aria-labelledby="shelf-title">
                <h2 className="section-title" id="shelf-title">
                  Games you'll play
                </h2>
                <p className="muted">
                  Your teacher turns your class work into these games. Join to see yours.
                </p>
                <GameShelf />
              </section>
            )}
            {classList.map((c) => {
              const classGames = allGames.filter((g) => g.class_id === c.id)
              return (
                <section key={c.id} className="student-class">
                  <h2 className="section-title">{c.name}</h2>
                  {classGames.length === 0 ? (
                    <p className="empty-state">No games yet. Check back soon!</p>
                  ) : (
                    <ul className="play-grid">
                      {classGames.map((game) => {
                        const best = bestScore(game.id)
                        // Gentle nudge only: past due and not played yet. Never red.
                        const overdue = !best && game.due_at !== null && isPast(game.due_at)
                        return (
                          <li key={game.id} className="play-item">
                            <button
                              type="button"
                              className="play-card"
                              onClick={() => void play(game)}
                              disabled={opening !== null}
                            >
                              <GameCover template={game.template} className="play-card-cover" />
                              <span className="play-card-body">
                                <span className="play-card-title">{game.title}</span>
                                <span className="play-card-meta">
                                  {GAME_TEMPLATES[game.template].name}
                                  {game.due_at &&
                                    !overdue &&
                                    ` · Due ${formatShortDate(game.due_at)}`}
                                </span>
                                {overdue && (
                                  <span className="play-card-due">
                                    Was due {formatShortDate(game.due_at!)}. You can still play!
                                  </span>
                                )}
                                <span className="play-card-foot">
                                  <span className="play-card-best">
                                    {!best
                                      ? 'Not played yet'
                                      : GAME_TEMPLATES[game.template].scoring === 'points'
                                        ? `Best: ${bestPoints(game.id).toLocaleString()} points`
                                        : `Best: ${best.score} of ${best.total}`}
                                  </span>
                                  <span className="button button--primary button--small">
                                    {opening === game.id
                                      ? 'Opening…'
                                      : best
                                        ? 'Play again'
                                        : 'Play'}
                                  </span>
                                </span>
                              </span>
                            </button>
                            {c.leaderboard_enabled && (
                              <button
                                type="button"
                                className="button button--ghost button--small"
                                onClick={() => setBoard(game)}
                              >
                                Top scores
                              </button>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              )
            })}
          </div>
          <aside
            className={
              !classes.loading && classList.length === 0
                ? 'student-side student-side--first'
                : 'student-side'
            }
            aria-labelledby="join-title"
          >
            <JoinClassForm
              first={!classes.loading && classList.length === 0}
              onJoined={(name) => {
                setJoinedMessage(`You joined ${name}!`)
                classes.reload()
              }}
            />
          </aside>
        </div>
      </main>

      {board && (
        <LeaderboardDialog
          gameId={board.id}
          title={board.title}
          speedBonus={board.speed_bonus}
          onClose={() => setBoard(null)}
        />
      )}

      {playing && (
        <LazyGamePlayer
          title={playing.game.title}
          template={playing.game.template}
          questionSet={playing.game.questionSet}
          shuffleQuestions={playing.game.shuffleQuestions}
          shuffleChoices={playing.game.shuffleChoices}
          speedBonus={playing.game.speedBonus}
          timeLimitSeconds={playing.game.timeLimitSeconds}
          lives={playing.game.lives}
          endless={playing.game.endless}
          bestPoints={playing.bestPoints}
          previousBest={playing.previousBest}
          newRound={(onlyIds) => studentRound(playing.gameId, onlyIds)}
          onSaved={sessions.reload}
          onClose={() => setPlaying(null)}
        />
      )}
    </div>
  )
}
