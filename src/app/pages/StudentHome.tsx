import { useState } from 'react'
import type { FormEvent } from 'react'
import { AppHeader } from '@/app/components/AppHeader'
import { LeaderboardDialog } from '@/app/components/LeaderboardDialog'
import { LazyGamePlayer } from '@/app/components/LazyGamePlayer'
import { ShopDialog } from '@/app/components/ShopDialog'
import { useAsync } from '@/app/hooks/useAsync'
import { GAME_TEMPLATES } from '@/games/templates'
import { joinClass, listClasses } from '@/lib/classes'
import { byDueDate, formatShortDate, isPast } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { getGameForPlay, listGamesForClasses, listPlaySessions } from '@/lib/games'
import type { GameInstance, PlayableGame } from '@/lib/games'
import type { EquippedCosmetics } from '@/lib/cosmetics'
import { studentRound } from '@/lib/play'
import type { Profile } from '@/lib/profiles'
import { buyCosmetic, equipCosmetic, loadMyCosmetics } from '@/lib/shop'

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
  // Coins and the shop show when any of the student's classes has rewards on (game-design §12).
  const rewardsOn = (classes.data ?? []).some((c) => c.rewards_enabled)
  const mine = useAsync(() => (rewardsOn ? loadMyCosmetics() : Promise.resolve(null)), [rewardsOn])
  const [shopOpen, setShopOpen] = useState(false)
  const [shopBusy, setShopBusy] = useState(false)
  const [shopError, setShopError] = useState<string | null>(null)

  async function shopAction(action: () => Promise<unknown>) {
    setShopBusy(true)
    setShopError(null)
    try {
      await action()
      mine.reload()
    } catch (err) {
      setShopError(errorMessage(err))
    } finally {
      setShopBusy(false)
    }
  }

  const [joinedMessage, setJoinedMessage] = useState<string | null>(null)
  const [playing, setPlaying] = useState<{
    gameId: string
    game: PlayableGame
    bestPoints: number
    previousBest: { score: number; points: number } | null
    // Fixed when the game opens, so a coin reload after the play can't restart the game.
    cosmetics: EquippedCosmetics | undefined
    showCoins: boolean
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
        cosmetics: mine.data?.equipped,
        showCoins: (classes.data ?? []).some((c) => c.id === game.class_id && c.rewards_enabled),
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
        {rewardsOn && mine.data && (
          <div className="rewards-bar">
            <span className="rewards-coins">🪙 {mine.data.balance} coins</span>
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => setShopOpen(true)}
            >
              🛍️ Shop
            </button>
          </div>
        )}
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
            const classGames = (games.data ?? []).filter((g) => g.class_id === c.id).sort(byDueDate)
            return (
              <section key={c.id} className="student-class">
                <h2>{c.name}</h2>
                {classGames.length === 0 ? (
                  <p className="muted">No games yet. Check back soon!</p>
                ) : (
                  <ul className="game-grid">
                    {classGames.map((game) => {
                      const best = bestScore(game.id)
                      // Gentle nudge only: past due and not played yet. Never red.
                      const overdue = !best && game.due_at !== null && isPast(game.due_at)
                      return (
                        <li key={game.id}>
                          <button
                            type="button"
                            className={
                              overdue ? 'card play-card play-card--overdue' : 'card play-card'
                            }
                            onClick={() => void play(game)}
                            disabled={opening !== null}
                          >
                            <span className="play-card-icon" aria-hidden="true">
                              {GAME_TEMPLATES[game.template].icon}
                            </span>
                            <span className="play-card-title">{game.title}</span>
                            {game.due_at && (
                              <span className="play-card-due">
                                {overdue
                                  ? `Was due ${formatShortDate(game.due_at)}. You can still play!`
                                  : `Due ${formatShortDate(game.due_at)}`}
                              </span>
                            )}
                            <span className="play-card-best">
                              {!best
                                ? 'New!'
                                : GAME_TEMPLATES[game.template].scoring === 'points'
                                  ? `Best: ${bestPoints(game.id)} points 🏆`
                                  : `Best: ${best.score} of ${best.total} ⭐`}
                            </span>
                            <span className="button button--primary">
                              {opening === game.id ? 'Opening…' : 'Play!'}
                            </span>
                          </button>
                          {c.leaderboard_enabled && (
                            <button
                              type="button"
                              className="button button--ghost button--small"
                              onClick={() => setBoard(game)}
                            >
                              🏆 Top scores
                            </button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )
          })
        )}
        {shopOpen && mine.data && (
          <ShopDialog
            balance={mine.data.balance}
            owned={mine.data.owned}
            equipped={mine.data.equipped}
            busy={shopBusy}
            error={shopError}
            onBuy={(id) => void shopAction(() => buyCosmetic(id))}
            onEquip={(slot, id) => void shopAction(() => equipCosmetic(slot, id))}
            onClose={() => {
              setShopOpen(false)
              setShopError(null)
            }}
          />
        )}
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
          cosmetics={playing.cosmetics}
          showCoins={playing.showCoins}
          newRound={(onlyIds) => studentRound(playing.gameId, onlyIds)}
          onSaved={() => {
            sessions.reload()
            mine.reload()
          }}
          onClose={() => setPlaying(null)}
        />
      )}
    </div>
  )
}
