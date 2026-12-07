import { StarGlyph } from '@/app/components/StarGlyph'
import type { EndScreenModel } from '@/lib/endScreen'

type EndScreenProps = {
  /** Null while the score is still being saved. */
  model: EndScreenModel | null
  saveError: string | null
  onRetrySave: () => void
  missedCount: number
  /** Missed question prompt -> why the right answer is right, when the teacher shows answers. */
  explanations?: Record<string, string>
  onPractice: () => void
  onPlayAgain: () => void
  /** Shown instead of Play again when the game can't be played again (out of tries, closed). */
  playAgainLock?: string | null
  onDone: () => void
}

/**
 * The end-of-level card (context/game-design.md §7): what the student got right, stars,
 * "New best!", then what to practice (folded unless practice is the next step), coins last. No shop link, no upsell; Done goes back.
 */
export function EndScreen({
  model,
  saveError,
  onRetrySave,
  missedCount,
  explanations = {},
  onPractice,
  onPlayAgain,
  playAgainLock = null,
  onDone,
}: EndScreenProps) {
  const practiceFirst = model?.primary === 'practice'
  return (
    <section className="end-screen" aria-labelledby="end-screen-title" aria-live="polite">
      {saveError ? (
        <>
          <h2 id="end-screen-title">Couldn't save your score</h2>
          <p>{saveError}</p>
          <button type="button" className="button button--primary" onClick={onRetrySave}>
            Try saving again
          </button>
        </>
      ) : !model ? (
        <h2 id="end-screen-title">Saving your score…</h2>
      ) : (
        <>
          <h2 id="end-screen-title">{model.headline}</h2>
          {model.points !== null && <p className="end-screen-points">{model.points} points</p>}
          {model.stars !== null && (
            <p className="end-screen-stars" role="img" aria-label={`${model.stars} of 3 stars`}>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={i < model.stars! ? 'end-star end-star--on' : 'end-star'}
                  style={{ animationDelay: `${i * 400}ms` }}
                  aria-hidden="true"
                >
                  <StarGlyph />
                </span>
              ))}
            </p>
          )}
          {model.newBest && <p className="end-screen-best">New best!</p>}
          {model.practice && (
            // Celebrate first: the list is one line to open, already open when practice is the next step.
            <details className="end-screen-practice" open={practiceFirst}>
              <summary>
                {model.practice.prompts.length + model.practice.more}{' '}
                {model.practice.prompts.length + model.practice.more === 1
                  ? 'question'
                  : 'questions'}{' '}
                to practice
              </summary>
              <ul>
                {model.practice.prompts.map((prompt) => (
                  <li key={prompt}>
                    {prompt}
                    {explanations[prompt] && (
                      <span className="end-screen-why">{explanations[prompt]}</span>
                    )}
                  </li>
                ))}
                {model.practice.more > 0 && <li>and {model.practice.more} more</li>}
              </ul>
            </details>
          )}
          {model.coins && (
            <p className="end-screen-coins">
              +{model.coins.amount} coins {model.coins.reason}
            </p>
          )}
          {model.note && <p className="muted">{model.note}</p>}
        </>
      )}
      <div className="button-row">
        {missedCount > 0 && (
          <button
            type="button"
            className={practiceFirst ? 'button button--primary' : 'button button--secondary'}
            onClick={onPractice}
          >
            Practice {missedCount} missed
          </button>
        )}
        {playAgainLock ? (
          <span className="end-screen-lock">{playAgainLock}</span>
        ) : (
          <button type="button" className="button button--secondary" onClick={onPlayAgain}>
            Play again
          </button>
        )}
        <button
          type="button"
          className={practiceFirst ? 'button button--secondary' : 'button button--primary'}
          onClick={onDone}
        >
          Done
        </button>
      </div>
    </section>
  )
}
