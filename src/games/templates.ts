import type { GameTemplateId } from '@/lib/types'

// Template metadata only, so the UI can list templates without loading Phaser.
// Keep in sync with the `game_template` enum in supabase/migrations.

export type GameTemplateInfo = {
  id: GameTemplateId
  name: string
  icon: string
  description: string
  /** One-line instructions shown under the game while it's being played. */
  howToPlay: string
  /**
   * What the player mainly sees as their score: right answers, or points. Any game with
   * the speed bonus on also shows points.
   */
  scoring: 'correct' | 'points'
  /** The question types it can play, for the game picker. */
  worksWith: string
}

export const GAME_TEMPLATES: Record<GameTemplateId, GameTemplateInfo> = {
  'target-shoot': {
    id: 'target-shoot',
    name: 'Target Shoot',
    icon: '🎯',
    description: 'Tap the target with the right answer.',
    howToPlay: 'Tap the target with the right answer.',
    scoring: 'correct',
    worksWith: 'Multiple choice and true/false',
  },
  'reef-runner': {
    id: 'reef-runner',
    name: 'Reef Runner',
    icon: '🐢',
    description: 'Swim the turtle through the gate with the right answer.',
    howToPlay:
      'Swim into the lane with the right answer: ← → (or A/D), keys 1–4, or tap a lane. Press ↑ or swipe up to swim through now.',
    scoring: 'points',
    worksWith: 'Multiple choice and true/false',
  },
  'fish-catch': {
    id: 'fish-catch',
    name: 'Fish Catch',
    icon: '🐟',
    description: 'Catch the fish that swims with the right answer.',
    howToPlay: 'Tap the fish with the right answer.',
    scoring: 'correct',
    worksWith: 'Multiple choice and true/false',
  },
  'boat-race': {
    id: 'boat-race',
    name: 'Boat Race',
    icon: '⛵',
    description: 'Race the other boats. Right answers make you faster!',
    howToPlay: 'Tap the buoy with the right answer to speed up your boat.',
    scoring: 'correct',
    worksWith: 'Multiple choice and true/false',
  },
}

export const GAME_TEMPLATE_LIST: GameTemplateInfo[] = Object.values(GAME_TEMPLATES)
