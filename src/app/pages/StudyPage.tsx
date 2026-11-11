import { useEffect, useState } from 'react'
import { Link } from '@/app/components/Link'
import { useAsync } from '@/app/hooks/useAsync'
import { errorMessage } from '@/lib/errors'
import { getStudyCards } from '@/lib/games'
import type { GameInstance } from '@/lib/games'

/** Flashcards for one game: the question, then (on a tap or Space) its answer. No score. */
export function StudyPage({ game }: { game: GameInstance | undefined }) {
  const gameId = game?.id ?? ''
  const cards = useAsync(() => (gameId ? getStudyCards(gameId) : Promise.resolve([])), [gameId])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const list = cards.data ?? []
  const card = list[index]

  function go(to: number) {
    setIndex(Math.max(0, Math.min(list.length - 1, to)))
    setFlipped(false)
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement) return
      if (event.code === 'Space') {
        event.preventDefault()
        setFlipped((f) => !f)
      } else if (event.code === 'ArrowRight') {
        setIndex((i) => Math.min(list.length - 1, i + 1))
        setFlipped(false)
      } else if (event.code === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1))
        setFlipped(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [list.length])

  return (
    <main className="column student-home study">
      <Link to="/progress" className="back-link">
        ← My progress
      </Link>
      <header className="title-row">
        <h1 className="greeting">Study: {game?.title ?? 'game'}</h1>
        <p className="lede">
          Flashcards of the questions you've answered. No score, just practice.
        </p>
      </header>
      {cards.error ? (
        <p className="form-error" role="alert">
          Couldn't load the cards: {errorMessage(cards.error)}
        </p>
      ) : cards.loading ? (
        <p className="muted">Loading cards…</p>
      ) : !card ? (
        <p className="empty-state">
          No cards yet. Play this game first; cards show the questions you've answered when your
          teacher shows answers.
        </p>
      ) : (
        <section className="study-deck" aria-label="Flashcards">
          <p className="muted num">
            Card {index + 1} of {list.length}
          </p>
          <button
            type="button"
            className={flipped ? 'study-card study-card--back' : 'study-card'}
            onClick={() => setFlipped(!flipped)}
            aria-label={
              flipped
                ? `Answer: ${card.answer}. Tap to see the question.`
                : `${card.prompt}. Tap to see the answer.`
            }
          >
            <span className="study-side">{flipped ? 'Answer' : 'Question'}</span>
            <span className="study-text">{flipped ? card.answer : card.prompt}</span>
            <span className="study-hint">
              {flipped ? 'Tap to see the question' : 'Tap or press Space to flip'}
            </span>
          </button>
          <div className="button-row study-nav">
            <button
              type="button"
              className="button button--secondary"
              onClick={() => go(index - 1)}
              disabled={index === 0}
            >
              ← Previous
            </button>
            <button
              type="button"
              className="button button--primary"
              onClick={() => go(index + 1)}
              disabled={index === list.length - 1}
            >
              Next →
            </button>
          </div>
        </section>
      )}
    </main>
  )
}
