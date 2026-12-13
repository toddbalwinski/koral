import { useEffect, useRef } from 'react'
import { GameCover } from '@/app/components/GameCover'
import type { GameTemplateInfo } from '@/games/templates'

/** Before the first round: what the game is, how to play it, and Start. Nothing runs until then. */
export function GameStart({
  title,
  info,
  facts,
  practice,
  onStart,
}: {
  title: string
  info: GameTemplateInfo
  /** "10 questions", "30 seconds each", ... */
  facts: readonly string[]
  practice: boolean
  onStart: () => void
}) {
  const start = useRef<HTMLButtonElement>(null)
  // Enter or Space starts right away, without hunting for the button.
  useEffect(() => start.current?.focus(), [])
  return (
    <section className="game-start" aria-labelledby="game-start-title">
      <GameCover template={info.id} className="game-start-cover" />
      <div className="game-start-body">
        <p className="muted">
          {info.name}
          {practice && ' · Practice'}
        </p>
        <h2 id="game-start-title">{title}</h2>
        <h3>How to play</h3>
        <p>{info.howToPlay}</p>
        <ul className="game-facts">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
        <button
          ref={start}
          type="button"
          className="button button--primary game-start-button"
          onClick={onStart}
        >
          Start
        </button>
      </div>
    </section>
  )
}
