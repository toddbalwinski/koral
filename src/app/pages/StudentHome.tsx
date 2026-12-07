import { useCallback, useEffect, useState } from 'react'
import { playLock } from '@/lib/playLimits'
import type { FormEvent } from 'react'
import { AppHeader } from '@/app/components/AppHeader'
import { LeaderboardDialog } from '@/app/components/LeaderboardDialog'
import { ClassReef } from '@/app/components/ClassReef'
import { GameCover, GameShelf } from '@/app/components/GameCover'
import { streak } from '@/lib/badges'
import { REVIEW_COINS, todaysReview } from '@/lib/review'
import { LazyGamePlayer } from '@/app/components/LazyGamePlayer'
import { Link } from '@/app/components/Link'
import { ShopDialog } from '@/app/components/ShopDialog'
import { Tour } from '@/app/components/Tour'
import { STUDENT_TOUR } from '@/app/components/tourSteps'
import { ReefPage } from '@/app/pages/ReefPage'
import { useAsync } from '@/app/hooks/useAsync'
import { ProgressPage } from '@/app/pages/ProgressPage'
import { StudyPage } from '@/app/pages/StudyPage'
import { match, navigate, usePath } from '@/app/router'
import { GAME_TEMPLATES } from '@/games/templates'
import { joinClass, listClasses } from '@/lib/classes'
import { byDueDate, formatShortDate, isPast } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { getGameForPlay, listGamesForClasses, listPlaySessions } from '@/lib/games'
import type { GameInstance, PlayableGame } from '@/lib/games'
import type { EquippedCosmetics } from '@/lib/cosmetics'
import { studentRound } from '@/lib/play'
import { listPlayAnswers } from '@/lib/results'
import { cleanName } from '@/lib/names'
import { setMyName } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'
import { buyCosmetic, equipCosmetic, loadMyCosmetics } from '@/lib/shop'
import { tourSeen } from '@/lib/tour'

const CLASS_KEY = 'koral:student-class'

function JoinClassForm({
  first,
  onJoined,
}: {
  first: boolean
  onJoined: (className: string, classId: string) => void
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
      onJoined(joined.name, joined.id)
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

/** The teacher flagged the student's name: it's hidden from classmates until they choose another. */
function NewNameCard({
  profile,
  onChanged,
}: {
  profile: Profile
  onChanged: (profile: Profile) => void
}) {
  const [name, setName] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const clean = cleanName(name)
  return (
    <form
      className="panel-tonal join-form"
      aria-labelledby="new-name-title"
      onSubmit={(e) => {
        e.preventDefault()
        if (!clean) return
        setPending(true)
        setError(null)
        setMyName(profile.id, clean)
          .then(onChanged)
          .catch((err: unknown) => setError(errorMessage(err)))
          .finally(() => setPending(false))
      }}
    >
      <h2 className="section-title" id="new-name-title">
        Choose a new name
      </h2>
      <p className="muted">
        Your teacher asked you to pick a different name. Until you do, classmates see "A classmate".
      </p>
      <label className="field">
        <span>Your name</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="submit" className="button button--primary" disabled={pending || !clean}>
        {pending ? 'Saving…' : 'Save my name'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

export function StudentHome({
  profile,
  onProfileChange,
}: {
  profile: Profile
  onProfileChange: (profile: Profile) => void
}) {
  const path = usePath()
  const classes = useAsync(listClasses, [])
  const classIds = (classes.data ?? []).map((c) => c.id)
  const games = useAsync(() => listGamesForClasses(classIds), [classIds.join(',')])
  const gameIds = (games.data ?? []).map((g) => g.id)
  const sessions = useAsync(() => listPlaySessions(gameIds), [gameIds.join(',')])
  // Practice and review rounds: for the streak and badges (they're never shown as scores).
  const practice = useAsync(
    () => listPlaySessions(gameIds, { practice: true }),
    [gameIds.join(',')],
  )
  // Today's review: missed questions that are due again. Reloaded after every play.
  const review = useAsync(
    () => (gameIds.length ? todaysReview() : Promise.resolve([])),
    [gameIds.join(','), sessions.data?.length ?? 0, practice.data?.length ?? 0],
  )
  const days = streak(
    [...(sessions.data ?? []), ...(practice.data ?? [])].map((p) => p.completed_at),
  )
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
  // With several classes, one shows at a time; the choice is remembered on this device.
  const [pickedClass, setPickedClass] = useState(() => {
    try {
      return localStorage.getItem(CLASS_KEY)
    } catch {
      return null
    }
  })
  function pickClass(id: string) {
    setPickedClass(id)
    try {
      localStorage.setItem(CLASS_KEY, id)
    } catch {
      // Private windows can refuse storage; the pick still holds for this visit.
    }
  }
  const [playing, setPlaying] = useState<{
    gameId: string
    game: PlayableGame
    bestPoints: number
    previousBest: { score: number; points: number } | null
    /** A practice round of just these questions, or undefined for the whole game. */
    practiceIds?: string[]
    /** A daily review (the practice round moves due questions on and pays coins). */
    review?: boolean
    // Fixed when the game opens, so a coin reload after the play can't restart the game.
    cosmetics: EquippedCosmetics | undefined
    showCoins: boolean
  } | null>(null)
  const [board, setBoard] = useState<GameInstance | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const [playError, setPlayError] = useState<string | null>(null)

  async function play(game: GameInstance, practiceIds?: string[], review = false) {
    setPlayError(null)
    setOpening(game.id)
    try {
      const playable = await getGameForPlay(game.id)
      const best = bestScore(game.id)
      setPlaying({
        gameId: game.id,
        practiceIds,
        review,
        game: playable,
        bestPoints: bestPoints(game.id),
        previousBest: best ? { score: best.score, points: bestPoints(game.id) } : null,
        cosmetics: mine.data?.equipped,
        showCoins: (classes.data ?? []).some((c) => c.id === game.class_id && c.rewards_enabled),
      })
      navigate(`/play/${game.id}`)
    } catch {
      setPlayError("Oops! We couldn't open that game. Try again, or tell your teacher.")
      navigate('/', { replace: true })
    } finally {
      setOpening(null)
    }
  }

  // /play/<game> opens that game: from a refresh, a shared link, or the forward button.
  const routeGameId = match('/play/:gameId', path)?.gameId ?? null
  const routeGame = (games.data ?? []).find((g) => g.id === routeGameId)
  useEffect(() => {
    // Syncing with the URL (an outside system): loading the game is async and sets state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (routeGame && playing?.gameId !== routeGame.id && opening === null) void play(routeGame)
    // play() reads state that changes as it runs; re-run only when the route or games change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeGame])

  function playsOf(gameId: string) {
    return (sessions.data ?? []).filter((s) => s.game_instance_id === gameId)
  }

  /** Why the game can't be started now ("Closed", ...), or null. Practice is never locked. */
  function lockOf(game: GameInstance) {
    return playLock(game, playsOf(game.id).length)
  }

  function lockOfId(gameId: string) {
    const game = (games.data ?? []).find((g) => g.id === gameId)
    return game ? lockOf(game) : null
  }

  function bestScore(gameId: string) {
    const plays = playsOf(gameId)
    if (plays.length === 0) return null
    return plays.reduce((best, s) => (s.score > best.score ? s : best))
  }

  // The questions missed in each game's latest play, for "Practice N missed" on its card.
  const latestIds = (games.data ?? []).flatMap((g) => {
    const latest = playsOf(g.id)[0] // newest first
    return latest ? [latest.id] : []
  })
  const latestAnswers = useAsync(() => listPlayAnswers(latestIds), [latestIds.join(',')])
  function missedIn(gameId: string): string[] {
    const latest = playsOf(gameId)[0]
    if (!latest) return []
    return (latestAnswers.data ?? [])
      .filter((a) => a.session_id === latest.id && !a.is_correct)
      .map((a) => a.question_id)
  }

  /** Highest points so far; 0 before a first play (plays from before points count as 0). */
  function bestPoints(gameId: string): number {
    return Math.max(0, ...playsOf(gameId).map((s) => s.points ?? 0))
  }

  const error = classes.error ?? games.error

  const classList = classes.data ?? []
  // First visit to home with a class joined: the walkthrough opens once (Tour in the top bar
  // replays it).
  const hasClass = classList.length > 0
  const [tourAsked, setTouring] = useState(false)
  const [tourClosed, setTourClosed] = useState(false)
  const endTour = useCallback(() => {
    setTouring(false)
    setTourClosed(true)
  }, [])
  const touring = tourAsked || (path === '/' && hasClass && !tourClosed && !tourSeen('student'))
  const allGames = [...(games.data ?? [])].sort(byDueDate)
  const nextGame = allGames.find((g) => !bestScore(g.id) && !lockOf(g))
  const shownClass = classList.find((c) => c.id === pickedClass) ?? classList[0]
  const toPlay = (classId: string) =>
    allGames.filter((g) => g.class_id === classId && !bestScore(g.id)).length
  const firstName = profile.display_name.split(' ')[0] || 'there'
  const lede = classes.loading
    ? 'Loading your games…'
    : classList.length === 0
      ? 'Type the code your teacher gave you to join your class.'
      : allGames.length === 0
        ? 'No games yet. Your teacher will add some soon.'
        : 'You’ve played every game. Play one again to beat your best.'

  // The reef shop for one of the student's classes (rewards and the reef on).
  const reefClassId = match('/reef/:classId', path)?.classId
  if (reefClassId) {
    const reefClass = classList.find((c) => c.id === reefClassId)
    return (
      <div className="app-shell">
        <AppHeader profile={profile} />
        {reefClass && reefClass.reef_enabled && reefClass.rewards_enabled ? (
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
              {classes.loading ? 'Loading…' : "This class's reef shop isn't open."}{' '}
              <Link to="/">Back home</Link>
            </p>
          </main>
        )}
      </div>
    )
  }

  // My progress and study pages share the header and the data loaded here.
  const studyGameId = match('/study/:gameId', path)?.gameId
  if (path === '/progress' || studyGameId) {
    return (
      <div className="app-shell">
        <AppHeader profile={profile} />
        {studyGameId ? (
          <StudyPage game={allGames.find((g) => g.id === studyGameId)} />
        ) : (
          <ProgressPage
            games={allGames}
            plays={sessions.data ?? []}
            practiceRounds={practice.data?.length ?? 0}
            bestStreak={days.best}
          />
        )}
      </div>
    )
  }

  return (
    <div className="app-shell">
      <AppHeader profile={profile} />
      <main className="column student-home">
        <header className="title-row" data-tour="greeting">
          <h1 className="greeting">Hi, {firstName}</h1>
          {/* With a game to play, the big card below says it; otherwise one line says what's next. */}
          {!nextGame && <p className="lede">{lede}</p>}
          {days.current >= 2 && (
            <p className="streak-dots" aria-label={`${days.current} days in a row`}>
              {Array.from({ length: Math.min(days.current, 7) }, (_, i) => (
                <span key={i} className="streak-dot" aria-hidden="true" />
              ))}
              <span className="streak-count" aria-hidden="true">
                {days.current}
              </span>
            </p>
          )}
        </header>
        {nextGame && !classes.loading && (
          <button
            type="button"
            className="play-next"
            onClick={() => void play(nextGame)}
            disabled={opening !== null}
          >
            <GameCover template={nextGame.template} className="play-next-cover" />
            <span className="play-next-body">
              <span className="play-next-label">Play next</span>
              <span className="play-next-title">{nextGame.title}</span>
              {nextGame.due_at && (
                <span className="play-next-due">
                  {isPast(nextGame.due_at) ? 'Was due' : 'Due'} {formatShortDate(nextGame.due_at)}
                </span>
              )}
              <span className="button button--primary">
                {opening === nextGame.id ? 'Opening…' : 'Play'}
              </span>
            </span>
          </button>
        )}
        {profile.name_flagged && <NewNameCard profile={profile} onChanged={onProfileChange} />}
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

        {(review.data ?? []).length > 0 && (
          <section className="review-card" aria-labelledby="review-title" data-tour="review">
            <h2 className="section-title" id="review-title">
              Today's review
            </h2>
            <p className="muted">
              Questions you missed are back for another try.
              {rewardsOn && ` Each right answer earns ${REVIEW_COINS} coins.`}
            </p>
            <ul className="review-games">
              {review.data!.map((group) => {
                const game = allGames.find((g) => g.id === group.gameId)
                return (
                  <li key={group.gameId}>
                    <span>
                      <strong>{group.title}</strong>{' '}
                      <span className="muted">
                        {group.questionIds.length}{' '}
                        {group.questionIds.length === 1 ? 'question' : 'questions'}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="button button--primary button--small"
                      disabled={!game || opening !== null}
                      onClick={() => game && void play(game, group.questionIds, true)}
                    >
                      {opening === group.gameId ? 'Opening…' : 'Review'}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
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
            {classList.length > 1 && (
              <nav className="class-tabs" aria-label="Your classes">
                {classList.map((c) => {
                  const left = toPlay(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className="class-tab"
                      aria-pressed={c.id === shownClass?.id}
                      onClick={() => pickClass(c.id)}
                    >
                      <span className="class-tab-name">{c.name}</span>
                      <span className="class-tab-meta">
                        {left === 0 ? 'All played' : `${left} to play`}
                      </span>
                    </button>
                  )
                })}
              </nav>
            )}
            {(shownClass ? [shownClass] : []).map((c) => {
              const classGames = allGames.filter((g) => g.class_id === c.id)
              return (
                <section key={c.id} className="student-class">
                  <h2 className={classList.length > 1 ? 'visually-hidden' : 'section-title'}>
                    {c.name}
                  </h2>
                  {c.reef_enabled && (
                    <ClassReef
                      classId={c.id}
                      className={c.name}
                      audience="student"
                      canShop={c.rewards_enabled}
                      goal={{
                        stars: c.reef_goal_stars,
                        reward: c.reef_goal_reward,
                        by: c.reef_goal_by,
                      }}
                      refreshKey={sessions.data?.length ?? 0}
                    />
                  )}
                  {classGames.length === 0 ? (
                    <p className="empty-state">No games yet. Check back soon!</p>
                  ) : (
                    <ul className="play-grid" data-tour="games">
                      {classGames.map((game) => {
                        const best = bestScore(game.id)
                        // Gentle nudge only: past due and not played yet. Never red.
                        const overdue = !best && game.due_at !== null && isPast(game.due_at)
                        const lock = lockOf(game)
                        return (
                          <li key={game.id} className="play-item">
                            <button
                              type="button"
                              className="play-card"
                              onClick={() => void play(game)}
                              disabled={opening !== null || lock !== null}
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
                                {/* Every card has the same parts, so a row of cards ends level. */}
                                <span className="play-card-foot">
                                  <span className="play-card-best">
                                    {overdue ? (
                                      <span className="play-card-due">
                                        Was due {formatShortDate(game.due_at!)}
                                      </span>
                                    ) : !best ? (
                                      'Not played yet'
                                    ) : GAME_TEMPLATES[game.template].scoring === 'points' ? (
                                      `Best: ${bestPoints(game.id).toLocaleString()} points`
                                    ) : (
                                      `Best: ${best.score} of ${best.total}`
                                    )}
                                  </span>
                                  <span
                                    className={
                                      lock
                                        ? 'play-card-lock'
                                        : 'button button--primary button--small'
                                    }
                                  >
                                    {lock ??
                                      (opening === game.id
                                        ? 'Opening…'
                                        : best
                                          ? 'Play again'
                                          : 'Play')}
                                  </span>
                                </span>
                              </span>
                            </button>
                            {missedIn(game.id).length > 0 && (
                              <button
                                type="button"
                                className="button button--secondary button--small"
                                onClick={() => void play(game, missedIn(game.id))}
                                disabled={opening !== null}
                              >
                                Practice {missedIn(game.id).length} missed
                              </button>
                            )}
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
            aria-label="Coins and classes"
          >
            {rewardsOn && mine.data && (
              <section
                className="panel-tonal rewards-panel"
                aria-labelledby="coins-title"
                data-tour="coins"
              >
                <h2 className="section-title" id="coins-title">
                  Your coins
                </h2>
                <p className="rewards-coins num">{mine.data.balance.toLocaleString()}</p>
                <button
                  type="button"
                  className="button button--secondary button--small"
                  onClick={() => setShopOpen(true)}
                >
                  Open the shop
                </button>
              </section>
            )}
            <JoinClassForm
              first={!classes.loading && classList.length === 0}
              onJoined={(name, id) => {
                pickClass(id)
                setJoinedMessage(`You joined ${name}!`)
                classes.reload()
              }}
            />
            {hasClass && (
              <button
                type="button"
                className="button button--ghost button--small tour-again"
                onClick={() => setTouring(true)}
              >
                Take the tour
              </button>
            )}
          </aside>
        </div>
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

      {playing && routeGameId === playing.gameId && (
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
          readAloudSupport={playing.game.readAloud}
          showCoins={playing.showCoins}
          newRound={(onlyIds) => studentRound(playing.gameId, onlyIds, { review: playing.review })}
          practiceIds={playing.practiceIds}
          playAgainLock={lockOfId(playing.gameId)}
          onSaved={() => {
            sessions.reload()
            practice.reload()
            mine.reload()
          }}
          onClose={() => {
            setPlaying(null)
            navigate('/')
          }}
        />
      )}
      {touring && !playing && <Tour id="student" steps={STUDENT_TOUR} onClose={endTour} />}
    </div>
  )
}
