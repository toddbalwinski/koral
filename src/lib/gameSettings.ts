import type { GameTemplateId } from '@/lib/types'

export type GameSettings = {
  shuffleQuestions: boolean
  shuffleChoices: boolean
  speedBonus: boolean
  /** Seconds per question, or null for no timer. Reef Runner has no timer: its gates set the pace. */
  timeLimitSeconds: number | null
  /** Reef Runner only: wrong answers allowed before the game ends, or null for no limit. */
  lives: number | null
  /** Reef Runner only: repeat the questions in new rounds until the lives run out. */
  endless: boolean
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  shuffleQuestions: false,
  shuffleChoices: false,
  speedBonus: false,
  timeLimitSeconds: null,
  lives: 2,
  endless: false,
}

/**
 * The settings as stored for `template`: only Reef Runner keeps lives and endless, and
 * Reef Runner never has a timer. Use before saving so switching type leaves nothing stale.
 */
export function settingsForTemplate(
  template: GameTemplateId,
  settings: GameSettings,
): GameSettings {
  return template === 'reef-runner'
    ? { ...settings, timeLimitSeconds: null }
    : { ...settings, lives: null, endless: false }
}
