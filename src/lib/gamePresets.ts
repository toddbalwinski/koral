// Difficulty presets, goals, and the plain-English summary for the teacher's game form
// (context/game-design.md §8-§10). The server checks goals the same way (node B2).
import { DEFAULT_GAME_SETTINGS, settingsForTemplate } from '@/lib/gameSettings'
import type { GameSettings } from '@/lib/gameSettings'
import { DEFAULT_ENDLESS_STAR_ROUNDS } from '@/lib/stars'
import type { GameTemplateId } from '@/lib/types'

export type PresetId = 'relaxed' | 'standard' | 'challenge'

/** The knobs a preset owns. Timed games use the timer; Reef Runner uses lives instead. */
type Knobs = { timeLimitSeconds: number | null; lives: number | null; speedBonus: boolean }

export type Preset = {
  id: PresetId
  name: string
  description: string
  timed: Pick<Knobs, 'timeLimitSeconds' | 'speedBonus'>
  reefRunner: Pick<Knobs, 'lives' | 'speedBonus'>
}

export const PRESETS: Preset[] = [
  {
    id: 'relaxed',
    name: 'Relaxed',
    description: 'No rush: take as long as you need.',
    timed: { timeLimitSeconds: null, speedBonus: false },
    reefRunner: { lives: 3, speedBonus: false },
  },
  {
    id: 'standard',
    name: 'Standard',
    description: 'A steady pace with time to think.',
    timed: { timeLimitSeconds: 30, speedBonus: false },
    reefRunner: { lives: 2, speedBonus: false },
  },
  {
    id: 'challenge',
    name: 'Challenge',
    description: 'Quick thinking: faster answers earn more points.',
    timed: { timeLimitSeconds: 15, speedBonus: true },
    reefRunner: { lives: 1, speedBonus: true },
  },
]

export const DEFAULT_PRESET: PresetId = 'standard'

function knobsFor(preset: Preset, template: GameTemplateId): Knobs {
  return template === 'reef-runner'
    ? { ...preset.reefRunner, timeLimitSeconds: null }
    : { ...preset.timed, lives: null }
}

/**
 * `base` with the preset's knobs applied, in stored form for `template`. Shuffles and
 * endless are left as they are.
 */
export function presetSettings(
  preset: PresetId,
  template: GameTemplateId,
  base: GameSettings = DEFAULT_GAME_SETTINGS,
): GameSettings {
  const found = PRESETS.find((p) => p.id === preset)!
  return settingsForTemplate(template, { ...base, ...knobsFor(found, template) })
}

/** The preset whose knobs match exactly, or 'custom'. Knobs the template doesn't use are ignored. */
export function detectPreset(
  settings: GameSettings,
  template: GameTemplateId,
): PresetId | 'custom' {
  const stored = settingsForTemplate(template, settings)
  const match = PRESETS.find((preset) => {
    const knobs = knobsFor(preset, template)
    return (
      stored.timeLimitSeconds === knobs.timeLimitSeconds &&
      stored.lives === knobs.lives &&
      stored.speedBonus === knobs.speedBonus
    )
  })
  return match ? match.id : 'custom'
}

/**
 * Settings after the game type changes: a preset stays the same preset; custom knobs carry
 * over, and Reef Runner gets the default lives if it had none (lives are stored off elsewhere).
 */
export function switchTemplate(
  settings: GameSettings,
  from: GameTemplateId,
  to: GameTemplateId,
): GameSettings {
  const preset = detectPreset(settings, from)
  if (preset !== 'custom') return presetSettings(preset, to, settings)
  const lives =
    to === 'reef-runner' && settings.lives === null ? DEFAULT_GAME_SETTINGS.lives : settings.lives
  return settingsForTemplate(to, { ...settings, lives })
}

/** Everything about how a game plays, as the new and edit game forms hold it. */
export type GameSetup = {
  settings: GameSettings
  goal: Goal
  endlessStarRounds: number
  revealAnswers: boolean
}

/** A new game: Standard, "finish the game", answers revealed. */
export function defaultGameSetup(template: GameTemplateId): GameSetup {
  return {
    settings: presetSettings(DEFAULT_PRESET, template),
    goal: DEFAULT_GOAL,
    endlessStarRounds: DEFAULT_ENDLESS_STAR_ROUNDS,
    revealAnswers: true,
  }
}

// Goals -------------------------------------------------------------------------------------

/**
 * `percent` null means "finish the game". `finishPercent` is how much of the game a play
 * that ran out of lives must get through to count as finished (only matters with lives).
 */
export type Goal = { percent: number | null; finishPercent: number }

export const DEFAULT_GOAL: Goal = { percent: null, finishPercent: 50 }
export const GOAL_PERCENTS = [50, 70, 80, 90, 100]
export const FINISH_PERCENTS = [25, 50, 75, 100]

/**
 * Whether one non-practice play meets the goal. `questions` is the question count;
 * `correct` and `answered` count every round. Exactly at the threshold counts.
 */
export function goalMet(
  goal: Goal,
  play: { correct: number; answered: number; questions: number },
): boolean {
  if (play.questions <= 0) return false
  if (goal.percent === null) {
    return play.answered * 100 >= goal.finishPercent * play.questions
  }
  return play.correct * 100 >= goal.percent * play.questions
}

/** The goal stored on a game (`game_instances.goal_percent` and `goal_finish_percent`). */
export function goalFromGame(game: {
  goal_percent: number | null
  goal_finish_percent: number
}): Goal {
  return { percent: game.goal_percent, finishPercent: game.goal_finish_percent }
}

/** A short label, e.g. "At least 80% correct". `livesOn` says whether the finish share applies. */
export function goalDescription(goal: Goal, livesOn: boolean): string {
  if (goal.percent !== null) return `At least ${goal.percent}% correct`
  const share = FINISH_SHARE[goal.finishPercent]
  return livesOn && share
    ? `Finish the game (or get through at least ${share} the questions)`
    : 'Finish the game'
}

// Summary sentence --------------------------------------------------------------------------

const FINISH_SHARE: Record<number, string> = {
  25: 'a quarter of',
  50: 'half',
  75: 'three quarters of',
}

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' })
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

/** "today", "tomorrow", a weekday within the coming week, otherwise "Nov 20". */
function dueWords(dueAt: string, now: Date): string {
  const due = new Date(dueAt)
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(due) - startOfDay(now)) / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days > 1 && days < 7) return weekday.format(due)
  return shortDate.format(due)
}

/**
 * One sentence describing what students will get, e.g. "Students get 30 seconds per
 * question, and they meet the goal by finishing the game by Friday."
 */
export function settingsSummary(
  settings: GameSettings,
  goal: Goal,
  dueAt: string | null,
  template: GameTemplateId,
  now: Date = new Date(),
): string {
  const s = settingsForTemplate(template, settings)
  const reefRunner = template === 'reef-runner'
  const clauses: string[] = []

  if (reefRunner) {
    clauses.push(
      s.lives === null
        ? 'A wrong answer never ends the game'
        : `Students have ${s.lives} ${s.lives === 1 ? 'life' : 'lives'}`,
    )
  } else {
    clauses.push(
      s.timeLimitSeconds === null
        ? "There's no timer"
        : `Students get ${s.timeLimitSeconds} seconds per question`,
    )
  }
  // Later clauses say "they" once the sentence has started with "Students".
  const who = clauses[0].startsWith('Students') ? 'they' : 'students'
  if (s.speedBonus) clauses.push('faster answers earn more points')
  if (s.endless) clauses.push('the questions repeat until their lives run out')

  let goalClause: string
  if (goal.percent !== null) {
    goalClause = `${who} need ${goal.percent}% correct to meet the goal`
  } else if (s.lives !== null && FINISH_SHARE[goal.finishPercent]) {
    goalClause = `${who} meet the goal by getting through at least ${FINISH_SHARE[goal.finishPercent]} the questions`
  } else {
    goalClause = `${who} meet the goal by finishing the game`
  }
  if (dueAt) goalClause += ` by ${dueWords(dueAt, now)}`
  clauses.push(goalClause)

  return `${clauses.slice(0, -1).join(', ')}, and ${clauses.at(-1)}.`
}
