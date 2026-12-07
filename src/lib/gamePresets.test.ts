import { describe, expect, it } from 'vitest'
import { dueAtFromDateInput } from '@/lib/dates'
import {
  DEFAULT_GOAL,
  DEFAULT_PRESET,
  FINISH_PERCENTS,
  GOAL_PERCENTS,
  PRESETS,
  detectPreset,
  goalDescription,
  goalFromGame,
  goalMet,
  presetSettings,
  settingsSummary,
  switchTemplate,
} from '@/lib/gamePresets'
import type { Goal } from '@/lib/gamePresets'
import { DEFAULT_GAME_SETTINGS, settingsForTemplate } from '@/lib/gameSettings'
import type { GameSettings } from '@/lib/gameSettings'
import type { GameTemplateId } from '@/lib/types'

// context/game-design.md §8 (presets), §9 (goals), §10 (summary sentence).
const TEMPLATES: GameTemplateId[] = [
  'target-shoot',
  'fish-catch',
  'boat-race',
  'reef-runner',
  'bubble-pop',
  'pearl-drop',
  'angler-light',
  'reef-defense',
  'puffer-launch',
]
const TIMED: GameTemplateId[] = [
  'target-shoot',
  'fish-catch',
  'boat-race',
  'bubble-pop',
  'pearl-drop',
  'angler-light',
  'reef-defense',
  'puffer-launch',
]

describe('presets (§8)', () => {
  it('lists Relaxed, Standard, Challenge, with Standard as the default', () => {
    expect(PRESETS.map((p) => p.id)).toEqual(['relaxed', 'standard', 'challenge'])
    expect(DEFAULT_PRESET).toBe('standard')
    for (const p of PRESETS) expect(p.description.length).toBeGreaterThan(10)
  })

  it.each(TIMED)('sets the timer and speed bonus for %s', (template) => {
    const knobs = (id: 'relaxed' | 'standard' | 'challenge') => {
      const s = presetSettings(id, template)
      return [s.timeLimitSeconds, s.speedBonus, s.lives]
    }
    expect(knobs('relaxed')).toEqual([null, false, null])
    expect(knobs('standard')).toEqual([30, false, null])
    expect(knobs('challenge')).toEqual([15, true, null])
  })

  it('sets lives and the speed bonus for Reef Runner, never a timer', () => {
    const knobs = (id: 'relaxed' | 'standard' | 'challenge') => {
      const s = presetSettings(id, 'reef-runner')
      return [s.lives, s.speedBonus, s.timeLimitSeconds]
    }
    expect(knobs('relaxed')).toEqual([3, false, null])
    expect(knobs('standard')).toEqual([2, false, null])
    expect(knobs('challenge')).toEqual([1, true, null])
  })

  describe.each(TEMPLATES)('%s', (template) => {
    it.each(PRESETS.map((p) => p.id))('%s is valid stored settings', (preset) => {
      const settings = presetSettings(preset, template)
      // Already in stored form, and inside the database's checks.
      expect(settingsForTemplate(template, settings)).toEqual(settings)
      if (settings.timeLimitSeconds !== null) {
        expect(settings.timeLimitSeconds).toBeGreaterThanOrEqual(5)
        expect(settings.timeLimitSeconds).toBeLessThanOrEqual(120)
      }
      if (settings.lives !== null) {
        expect(settings.lives).toBeGreaterThanOrEqual(1)
        expect(settings.lives).toBeLessThanOrEqual(5)
      }
      expect(!settings.endless || settings.lives !== null).toBe(true)
    })

    it.each(PRESETS.map((p) => p.id))('%s round-trips through detectPreset', (preset) => {
      expect(detectPreset(presetSettings(preset, template), template)).toBe(preset)
    })
  })

  it('keeps settings a preset does not own (shuffles, endless)', () => {
    const base: GameSettings = {
      ...DEFAULT_GAME_SETTINGS,
      shuffleQuestions: true,
      shuffleChoices: true,
      endless: true,
    }
    const s = presetSettings('challenge', 'reef-runner', base)
    expect([s.shuffleQuestions, s.shuffleChoices, s.endless]).toEqual([true, true, true])
    // Other templates store endless off.
    expect(presetSettings('challenge', 'boat-race', base).endless).toBe(false)
  })

  it('reports custom when any knob differs', () => {
    const standard = presetSettings('standard', 'target-shoot')
    expect(detectPreset({ ...standard, timeLimitSeconds: 20 }, 'target-shoot')).toBe('custom')
    expect(detectPreset({ ...standard, speedBonus: true }, 'target-shoot')).toBe('custom')
    const reef = presetSettings('standard', 'reef-runner')
    expect(detectPreset({ ...reef, lives: 4 }, 'reef-runner')).toBe('custom')
    expect(detectPreset({ ...reef, lives: null }, 'reef-runner')).toBe('custom')
  })

  it('ignores knobs the template does not use', () => {
    // A stale lives value on a Target Shoot game doesn't make it custom.
    const s = { ...presetSettings('relaxed', 'target-shoot'), lives: 5 }
    expect(detectPreset(s, 'target-shoot')).toBe('relaxed')
    // Nor does a stale timer on Reef Runner.
    const r = { ...presetSettings('relaxed', 'reef-runner'), timeLimitSeconds: 10 }
    expect(detectPreset(r, 'reef-runner')).toBe('relaxed')
  })

  it('does not count shuffles or endless when detecting', () => {
    const s = {
      ...presetSettings('standard', 'reef-runner'),
      shuffleQuestions: true,
      endless: true,
    }
    expect(detectPreset(s, 'reef-runner')).toBe('standard')
  })

  it('keeps the preset when the template changes', () => {
    const timed = presetSettings('challenge', 'target-shoot')
    expect(detectPreset(presetSettings('challenge', 'reef-runner', timed), 'reef-runner')).toBe(
      'challenge',
    )
  })
})

describe('goalMet (§9)', () => {
  const finish: Goal = DEFAULT_GOAL
  const play = (correct: number, answered: number, questions = 10) => ({
    correct,
    answered,
    questions,
  })

  it('defaults to "finish the game" with a 50% finish share', () => {
    expect(DEFAULT_GOAL).toEqual({ percent: null, finishPercent: 50 })
    expect(GOAL_PERCENTS).toEqual([50, 70, 80, 90, 100])
    expect(FINISH_PERCENTS).toEqual([25, 50, 75, 100])
  })

  it('finish: met by answering every question, whatever the score', () => {
    expect(goalMet(finish, play(0, 10))).toBe(true)
  })

  it('finish: an out-of-lives play counts once it reached the finish share, exactly included', () => {
    expect(goalMet(finish, play(3, 4))).toBe(false)
    expect(goalMet(finish, play(3, 5))).toBe(true)
    expect(goalMet({ percent: null, finishPercent: 25 }, play(0, 3))).toBe(true) // ceil(2.5) = 3
    expect(goalMet({ percent: null, finishPercent: 25 }, play(0, 2))).toBe(false)
    expect(goalMet({ percent: null, finishPercent: 100 }, play(9, 9))).toBe(false)
  })

  it('finish: endless plays count answers across rounds', () => {
    expect(goalMet(finish, play(10, 14))).toBe(true)
  })

  it('percent: met exactly at the threshold, not below', () => {
    expect(goalMet({ percent: 80, finishPercent: 50 }, play(8, 10))).toBe(true)
    expect(goalMet({ percent: 80, finishPercent: 50 }, play(7, 10))).toBe(false)
    expect(goalMet({ percent: 70, finishPercent: 50 }, play(2, 3, 3))).toBe(false) // 66.7%
    expect(goalMet({ percent: 100, finishPercent: 50 }, play(10, 10))).toBe(true)
  })

  it('percent: endless needs that share of the question count in right answers', () => {
    // 80% of 10 questions = 8 right answers, from any rounds.
    expect(goalMet({ percent: 80, finishPercent: 50 }, play(8, 12))).toBe(true)
    expect(goalMet({ percent: 80, finishPercent: 50 }, play(7, 12))).toBe(false)
  })

  it('is never met with no questions', () => {
    expect(goalMet(finish, play(0, 0, 0))).toBe(false)
  })
})

describe('settingsSummary (§10)', () => {
  // Wednesday, Nov 4 2026, local time.
  const now = new Date(2026, 10, 4, 15, 0)
  const due = (day: string) => dueAtFromDateInput(day)
  const summary = (
    preset: 'relaxed' | 'standard' | 'challenge',
    template: GameTemplateId,
    goal: Goal = DEFAULT_GOAL,
    dueAt: string | null = null,
    patch: Partial<GameSettings> = {},
  ) =>
    settingsSummary({ ...presetSettings(preset, template), ...patch }, goal, dueAt, template, now)

  it.each([
    [
      summary('standard', 'target-shoot', DEFAULT_GOAL, due('2026-11-06')),
      'Students get 30 seconds per question, and they meet the goal by finishing the game by Friday.',
    ],
    [
      summary('challenge', 'boat-race', { percent: 80, finishPercent: 50 }, due('2026-11-20')),
      'Students get 15 seconds per question, faster answers earn more points, and they need 80% correct to meet the goal by Nov 20.',
    ],
    [
      summary('relaxed', 'fish-catch'),
      "There's no timer, and students meet the goal by finishing the game.",
    ],
    [
      summary('standard', 'reef-runner'),
      'Students have 2 lives, and they meet the goal by getting through at least half the questions.',
    ],
    [
      summary('challenge', 'reef-runner', { percent: 70, finishPercent: 50 }, null, {
        endless: true,
      }),
      'Students have 1 life, faster answers earn more points, the questions repeat until their lives run out, and they need 70% correct to meet the goal.',
    ],
    [
      summary('standard', 'reef-runner', { percent: null, finishPercent: 100 }),
      'Students have 2 lives, and they meet the goal by finishing the game.',
    ],
    [
      summary('standard', 'reef-runner', { percent: null, finishPercent: 75 }, null, {
        endless: true,
      }),
      'Students have 2 lives, the questions repeat until their lives run out, and they meet the goal by getting through at least three quarters of the questions.',
    ],
    [
      summary('standard', 'reef-runner', DEFAULT_GOAL, null, { lives: null }),
      'A wrong answer never ends the game, and students meet the goal by finishing the game.',
    ],
  ])('%s', (actual, expected) => {
    expect(actual).toBe(expected)
  })

  it('says today and tomorrow, a weekday within a week, and a date after that', () => {
    const by = (day: string) => summary('relaxed', 'target-shoot', DEFAULT_GOAL, due(day))
    expect(by('2026-11-04')).toMatch(/by today\.$/)
    expect(by('2026-11-05')).toMatch(/by tomorrow\.$/)
    expect(by('2026-11-10')).toMatch(/by Tuesday\.$/)
    expect(by('2026-11-11')).toMatch(/by Nov 11\.$/)
    expect(by('2026-11-02')).toMatch(/by Nov 2\.$/)
  })
})

describe('goals on a game (§9)', () => {
  it('reads the stored goal, defaulting the finish share', () => {
    expect(goalFromGame({ goal_percent: null, goal_finish_percent: 50 })).toEqual(DEFAULT_GOAL)
    expect(goalFromGame({ goal_percent: 80, goal_finish_percent: 25 })).toEqual({
      percent: 80,
      finishPercent: 25,
    })
  })

  it('describes the goal for the Results view', () => {
    expect(goalDescription({ percent: 80, finishPercent: 50 }, true)).toBe('At least 80% correct')
    expect(goalDescription(DEFAULT_GOAL, false)).toBe('Finish the game')
    expect(goalDescription(DEFAULT_GOAL, true)).toBe(
      'Finish the game (or get through at least half the questions)',
    )
    expect(goalDescription({ percent: null, finishPercent: 100 }, true)).toBe('Finish the game')
  })
})

describe('switchTemplate', () => {
  it('keeps the preset when the game type changes', () => {
    const timed = presetSettings('relaxed', 'boat-race')
    const reef = switchTemplate(timed, 'boat-race', 'reef-runner')
    expect(detectPreset(reef, 'reef-runner')).toBe('relaxed')
    expect(reef.lives).toBe(3)
    expect(detectPreset(switchTemplate(reef, 'reef-runner', 'fish-catch'), 'fish-catch')).toBe(
      'relaxed',
    )
  })

  it('keeps custom knobs and gives Reef Runner default lives when it had none', () => {
    const custom = { ...presetSettings('standard', 'target-shoot'), timeLimitSeconds: 20 }
    const reef = switchTemplate(custom, 'target-shoot', 'reef-runner')
    expect(reef.lives).toBe(DEFAULT_GAME_SETTINGS.lives)
    expect(reef.timeLimitSeconds).toBeNull()
    const back = switchTemplate(reef, 'reef-runner', 'target-shoot')
    expect(back.lives).toBeNull()
  })
})
