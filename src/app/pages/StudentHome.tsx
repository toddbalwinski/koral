import { useCallback, useState } from 'react'
import { AppHeader } from '@/app/components/AppHeader'
import { LeaderboardDialog } from '@/app/components/LeaderboardDialog'
import { ShopDialog } from '@/app/components/ShopDialog'
import { ClassesColumn } from '@/app/components/student/ClassesColumn'
import { HomeGreeting } from '@/app/components/student/HomeGreeting'
import { HomeSide } from '@/app/components/student/HomeSide'
import { NewNameCard } from '@/app/components/student/NewNameCard'
import { OpenGamePlayer } from '@/app/components/student/OpenGamePlayer'
import { PlayNextCard } from '@/app/components/student/PlayNextCard'
import { ReviewCard } from '@/app/components/student/ReviewCard'
import { renderStudentSubpage } from '@/app/components/student/studentSubpage'
import { Tour } from '@/app/components/Tour'
import { STUDENT_TOUR } from '@/app/components/tourSteps'
import { useGameLauncher } from '@/app/hooks/useGameLauncher'
import { usePickedClass } from '@/app/hooks/usePickedClass'
import { useShopActions } from '@/app/hooks/useShopActions'
import { useStudentGames } from '@/app/hooks/useStudentGames'
import { usePath } from '@/app/router'
import { errorMessage } from '@/lib/errors'
import type { GameInstance } from '@/lib/games'
import type { Profile } from '@/lib/profiles'
import { buyCosmetic, equipCosmetic } from '@/lib/shop'
import { homeLede } from '@/lib/studentPlays'
import { tourSeen } from '@/lib/tour'

export function StudentHome({
  profile,
  onProfileChange,
}: {
  profile: Profile
  onProfileChange: (profile: Profile) => void
}) {
  const path = usePath()
  const data = useStudentGames()
  const { classes, classList, allGames, mine, rewardsOn } = data
  const shop = useShopActions(() => mine.reload())
  const [joinedMessage, setJoinedMessage] = useState<string | null>(null)
  const [pickedClass, pickClass] = usePickedClass()
  const { playing, opening, playError, play, closeGame, routeGameId } = useGameLauncher(data, path)
  const [board, setBoard] = useState<GameInstance | null>(null)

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
  const nextGame = allGames.find((g) => !data.bestScore(g.id) && !data.lockOf(g))
  const shownClass = classList.find((c) => c.id === pickedClass) ?? classList[0]
  const toPlay = (classId: string) =>
    allGames.filter((g) => g.class_id === classId && !data.bestScore(g.id)).length
  const firstName = profile.display_name.split(' ')[0] || 'there'
  const firstVisit = !classes.loading && classList.length === 0

  const subpage = renderStudentSubpage({ path, profile, data })
  if (subpage) return subpage

  return (
    <div className="app-shell">
      <AppHeader profile={profile} />
      <main className="column student-home">
        <HomeGreeting
          firstName={firstName}
          lede={nextGame ? null : homeLede(classes.loading, classList.length, allGames.length)}
          streakDays={data.days.current}
        />
        {nextGame && !classes.loading && (
          <PlayNextCard game={nextGame} opening={opening} onPlay={() => void play(nextGame)} />
        )}
        {profile.name_flagged && <NewNameCard profile={profile} onChanged={onProfileChange} />}
        {joinedMessage && (
          <p className="success" role="status">
            {joinedMessage}
          </p>
        )}
        {data.error ? (
          <p className="form-error" role="alert">
            {errorMessage(data.error)}
          </p>
        ) : null}
        {playError && (
          <p className="form-error" role="alert">
            {playError}
          </p>
        )}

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
          <ClassesColumn
            firstVisit={firstVisit}
            classes={classList}
            shownClass={shownClass}
            toPlay={toPlay}
            onPickClass={pickClass}
            data={data}
            opening={opening}
            onPlay={(game, practiceIds) => void play(game, practiceIds)}
            onLeaderboard={setBoard}
          />
          <HomeSide
            firstVisit={firstVisit}
            balance={rewardsOn && mine.data ? mine.data.balance : null}
            onOpenShop={shop.openShop}
            onJoined={(name, id) => {
              pickClass(id)
              setJoinedMessage(`You joined ${name}!`)
              classes.reload()
            }}
            onTour={hasClass ? () => setTouring(true) : null}
          />
        </div>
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
        <OpenGamePlayer playing={playing} data={data} onClose={closeGame} />
      )}
      {touring && !playing && <Tour id="student" steps={STUDENT_TOUR} onClose={endTour} />}
    </div>
  )
}
