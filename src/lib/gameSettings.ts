export type GameSettings = {
  shuffleQuestions: boolean
  shuffleChoices: boolean
  speedBonus: boolean
  /** Seconds per question, or null for no timer. */
  timeLimitSeconds: number | null
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  shuffleQuestions: false,
  shuffleChoices: false,
  speedBonus: false,
  timeLimitSeconds: null,
}
