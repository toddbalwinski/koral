import { useState } from 'react'
import { AppHeader } from '@/app/components/AppHeader'
import { GameShelf } from '@/app/components/GameCover'
import { LeaderboardDialog } from '@/app/components/LeaderboardDialog'
import { Link } from '@/app/components/Link'
import { ShopDialog } from '@/app/components/ShopDialog'
import { ClassCards } from '@/app/components/student/ClassCards'
import { HomeGreeting } from '@/app/components/student/HomeGreeting'
import { HomeSide } from '@/app/components/student/HomeSide'
import { NewNameCard } from '@/app/components/student/NewNameCard'
import { OpenGamePlayer } from '@/app/components/student/OpenGamePlayer'
import { PlayNextCard } from '@/app/components/student/PlayNextCard'
import { ReviewCard } from '@/app/components/student/ReviewCard'
import { StudentClassPage } from '@/app/components/student/StudentClassPage'
import { renderStudentSubpage } from '@/app/components/student/studentSubpage'
import { Tour } from '@/app/components/Tour'
import { STUDENT_TOUR } from '@/app/components/tourSteps'
import { useGameLauncher } from '@/app/hooks/useGameLauncher'
import { useShopActions } from '@/app/hooks/useShopActions'
import { useStudentGames } from '@/app/hooks/useStudentGames'
import { useTour } from '@/app/hooks/useTour'
import { match, navigate, usePath } from '@/app/router'
import { errorMessage } from '@/lib/errors'
import type { GameInstance } from '@/lib/games'
import type { Profile } from '@/lib/profiles'
import { buyCosmetic, equipCosmetic } from '@/lib/shop'
import { homeLede } from '@/lib/studentPlays'

export function StudentHome({
  profile,
  isAdmin,
  onProfileChange,
}: {
  profile: Profile
  isAdmin: boolean
  onProfileChange: (profile: Profile) => void
}) {
  const path = usePath()
  const data = useStudentGames()
  const { classes, classList, allGames, mine, rewardsOn } = data
  const shop = useShopActions(() => mine.reload())
  const [joinedMessage, setJoinedMessage] = useState<string | null>(null)
  const { playing, opening, playError, play, closeGame, routeGameId } = useGameLauncher(data, path)
  const [board, setBoard] = useState<GameInstance | null>(null)

  // First time in: the walkthrough opens when they land on home after signing in. If they've gone
  // somewhere else first (a link to a game), it stays shut: Settings -> Take the tour opens it.
  const tour = useTour(
    'student',
    profile,
    !classes.loading && !data.games.loading && !data.sessions.loading,
    path !== '/',
  )
  function startTour() {
    navigate('/')
    tour.start()
  }

  const nextGame = allGames.find((g) => !data.bestScore(g.id) && !data.lockOf(g))
  const firstVisit = !classes.loading && classList.length === 0
  const classId = match('/classes/:classId', path)?.classId
  const openClass = classList.find((c) => c.id === classId)

  const subpage = renderStudentSubpage({
    path,
    profile,
    data,
    onProfileChange,
    onTour: startTour,
  })

  const notices = (
    <>
      {data.error ? (
        <p className="form-error" role="alert">
          {errorMessage(data.error)}
        </p>
      ) : null}
      {playError && (
        <p className="form-error student-notice" role="alert">
          {playError}
        </p>
      )}
    </>
  )

  return (
    <div className="app-shell">
      <AppHeader profile={profile} isAdmin={isAdmin} />
      {subpage ??
        (openClass ? (
          <>
            {notices}
            <StudentClassPage
              key={openClass.id}
              klass={openClass}
              data={data}
              opening={opening}
              onPlay={(game, practiceIds) => void play(game, practiceIds)}
              onLeaderboard={setBoard}
            />
          </>
        ) : classId && !firstVisit ? (
          <main className="column student-home">
            <p className="muted">
              {classes.loading ? 'Loading…' : "You're not in that class."}{' '}
              <Link to="/">Back home</Link>
            </p>
          </main>
        ) : (
          <main className="column student-home">
            <HomeGreeting
              firstName={profile.display_name.split(' ')[0] || 'there'}
              lede={nextGame ? null : homeLede(classes.loading, classList.length, allGames.length)}
              streakDays={data.days.current}
            />
            {nextGame && !classes.loading && (
              <PlayNextCard
                game={nextGame}
                // With several classes, say whose game this is.
                className={
                  classList.length > 1
                    ? classList.find((c) => c.id === nextGame.class_id)?.name
                    : undefined
                }
                opening={opening}
                onPlay={() => void play(nextGame)}
              />
            )}
            {profile.name_flagged && <NewNameCard profile={profile} onChanged={onProfileChange} />}
            {joinedMessage && (
              <p className="success" role="status">
                {joinedMessage}
              </p>
            )}
            {notices}

            {(data.review.data ?? []).length > 0 && (
              <ReviewCard
                groups={data.review.data!}
                games={allGames}
                rewardsOn={rewardsOn}
                opening={opening}
                onReview={(game, questionIds) => void play(game, questionIds, true)}
              />
            )}

            <div className="student-grid">
              {firstVisit ? (
                <section
                  className="student-classes panel-tonal first-run-steps"
                  aria-labelledby="shelf-title"
                >
                  <h2 className="section-title" id="shelf-title">
                    Games you'll play
                  </h2>
                  <p className="muted">
                    Your teacher turns your class work into these games. Join to see yours.
                  </p>
                  <GameShelf />
                </section>
              ) : (
                <ClassCards data={data} />
              )}
              <HomeSide
                firstVisit={firstVisit}
                balance={rewardsOn && mine.data ? mine.data.balance : null}
                onOpenShop={shop.openShop}
                onJoined={(name) => {
                  setJoinedMessage(`You joined ${name}!`)
                  classes.reload()
                }}
              />
            </div>
          </main>
        ))}

      {shop.shopOpen && mine.data && (
        <ShopDialog
          balance={mine.data.balance}
          owned={mine.data.owned}
          equipped={mine.data.equipped}
          busy={shop.shopBusy}
          error={shop.shopError}
          onBuy={(id) => void shop.shopAction(() => buyCosmetic(id))}
          onEquip={(slot, id) => void shop.shopAction(() => equipCosmetic(slot, id))}
          onClose={shop.closeShop}
        />
      )}
      {board && (
        <LeaderboardDialog
          gameId={board.id}
          title={board.title}
          speedBonus={board.speed_bonus}
          onClose={() => setBoard(null)}
        />
      )}
      {playing && routeGameId === playing.gameId && (
        <OpenGamePlayer playing={playing} data={data} onClose={closeGame} />
      )}
      {tour.touring && path === '/' && !playing && (
        <Tour id="student" steps={STUDENT_TOUR} onClose={tour.end} />
      )}
    </div>
  )
}
