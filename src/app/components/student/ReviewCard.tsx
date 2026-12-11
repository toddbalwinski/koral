import type { GameInstance } from '@/lib/games'
import { REVIEW_COINS } from '@/lib/review'
import type { ReviewGroup } from '@/lib/review'

/** Today's review: each game with missed questions due again, and a button to review them. */
export function ReviewCard({
  groups,
  games,
  rewardsOn,
  opening,
  onReview,
}: {
  groups: readonly ReviewGroup[]
  games: readonly GameInstance[]
  rewardsOn: boolean
  opening: string | null
  onReview: (game: GameInstance, questionIds: string[]) => void
}) {
  return (
    <section className="review-card" aria-labelledby="review-title" data-tour="review">
      <h2 className="section-title" id="review-title">
        Today's review
      </h2>
      <p className="muted">
        Questions you missed are back for another try.
        {rewardsOn && ` Each right answer earns ${REVIEW_COINS} coins.`}
      </p>
      <ul className="review-games">
        {groups.map((group) => {
          const game = games.find((g) => g.id === group.gameId)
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
                onClick={() => game && onReview(game, group.questionIds)}
              >
                {opening === group.gameId ? 'Opening…' : 'Review'}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
