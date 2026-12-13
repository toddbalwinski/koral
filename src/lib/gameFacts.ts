/** What a player should know before a game starts, in a few words each (also under its "?"). */
export function gameFacts(game: {
  questions: number
  timeLimitSeconds: number | null
  speedBonus: boolean
  lives: number | null
  endless: boolean
}): string[] {
  const { questions, timeLimitSeconds, speedBonus, lives, endless } = game
  return [
    `${questions} ${questions === 1 ? 'question' : 'questions'}${endless ? ', again and again' : ''}`,
    timeLimitSeconds === null ? 'No timer: take your time' : `${timeLimitSeconds} seconds each`,
    ...(lives === null ? [] : [`${lives} ${lives === 1 ? 'life' : 'lives'}`]),
    ...(speedBonus ? ['Faster right answers earn more points'] : []),
    'Every 5th question counts double',
  ]
}
