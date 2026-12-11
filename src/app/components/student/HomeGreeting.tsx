/** "Hi, <name>", the line saying what's next (when there's no Play next card), and the streak. */
export function HomeGreeting({
  firstName,
  lede,
  streakDays,
}: {
  firstName: string
  /** Null when the Play next card says it. */
  lede: string | null
  streakDays: number
}) {
  return (
    <header className="title-row" data-tour="greeting">
      <h1 className="greeting">Hi, {firstName}</h1>
      {/* With a game to play, the big card below says it; otherwise one line says what's next. */}
      {lede !== null && <p className="lede">{lede}</p>}
      {streakDays >= 2 && (
        <p className="streak-dots" aria-label={`${streakDays} days in a row`}>
          {Array.from({ length: Math.min(streakDays, 7) }, (_, i) => (
            <span key={i} className="streak-dot" aria-hidden="true" />
          ))}
          <span className="streak-count" aria-hidden="true">
            {streakDays}
          </span>
        </p>
      )}
    </header>
  )
}
