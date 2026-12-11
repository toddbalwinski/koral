import type { GameTemplateId } from '@/lib/types'

// Template metadata only, so the UI can list templates without loading Phaser.
// Keep in sync with the `game_template` enum in supabase/migrations.

export type GameTemplateInfo = {
  id: GameTemplateId
  name: string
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
    description: 'A shooting gallery: hit the target with the right answer, and the ducks for fun.',
    howToPlay:
      'Tap the target with the right answer (or press its number). Tap the ducks on the water to count them.',
    scoring: 'correct',
    worksWith: 'Multiple choice, true/false, fill in the blank, typed word or number',
  },
  'reef-runner': {
    id: 'reef-runner',
    name: 'Reef Runner',
    description: 'Swim the turtle through the gate with the right answer.',
    howToPlay:
      'Swim into the lane with the right answer: ← → (or A/D), keys 1–4, or tap a lane. Press ↑ or swipe up to swim through now.',
    scoring: 'points',
    worksWith: 'Multiple choice, true/false, fill in the blank (word bank)',
  },
  'fish-catch': {
    id: 'fish-catch',
    name: 'Fish Catch',
    description: 'Catch the fish that swims with the right answer.',
    howToPlay: 'Tap the fish with the right answer.',
    scoring: 'correct',
    worksWith: 'Multiple choice, true/false, fill in the blank, typed word or number',
  },
  'boat-race': {
    id: 'boat-race',
    name: 'Boat Race',
    description: 'Race pirate ships round an island. Right answers fill your sails!',
    howToPlay:
      'Tap the buoy with the right answer for a boost. Press Space or tap the sea to switch lines and catch the wind.',
    scoring: 'correct',
    worksWith: 'Multiple choice, true/false, fill in the blank, typed word or number',
  },
  'bubble-pop': {
    id: 'bubble-pop',
    name: 'Bubble Pop',
    description: 'Pop the bubble with the right answer.',
    howToPlay: 'Tap the bubble with the right answer to pop it.',
    scoring: 'correct',
    worksWith: 'Multiple choice, true/false, fill in the blank, typed word or number',
  },
  'pearl-drop': {
    id: 'pearl-drop',
    name: 'Pearl Drop',
    description: 'Slide the clam under the pearl with the right answer.',
    howToPlay:
      'Slide the clam under the right pearl: ← → (or A/D), drag, or tap a column. Press ↑ or tap the clam to catch it now.',
    scoring: 'correct',
    worksWith: 'Multiple choice, true/false, fill in the blank, typed word or number',
  },
  'angler-light': {
    id: 'angler-light',
    name: 'Angler Light',
    description: 'Light up the deep sea and pick the fish with the right answer.',
    howToPlay:
      'Tap the fish with the right answer, or steer the light (arrow keys or drag) and press Space.',
    scoring: 'correct',
    worksWith: 'Multiple choice, true/false, fill in the blank, typed word or number',
  },
  'reef-defense': {
    id: 'reef-defense',
    name: 'Reef Defense',
    description:
      'Right answers pay pearls; build and upgrade towers to stop the fish reaching the reef.',
    howToPlay:
      'Tap the shell with the right answer (or press its number) for pearls, then tap a pad to build a tower.',
    scoring: 'correct',
    worksWith: 'Multiple choice, true/false, fill in the blank, typed word or number',
  },
  'puffer-launch': {
    id: 'puffer-launch',
    name: 'Puffer Launch',
    description: 'Launch the puffer fish at the sandcastle with the right answer.',
    howToPlay:
      'Pull the puffer back and let go: pull harder to fly farther, lower to fly higher. Or tap an answer, or aim with ← → and press Space.',
    scoring: 'correct',
    worksWith: 'Multiple choice, true/false, fill in the blank, typed word or number',
  },
  quiz: {
    id: 'quiz',
    name: 'Quiz',
    description: 'One question at a time: pick, check, or type the answer.',
    howToPlay: 'Pick or type your answer, then press Check.',
    scoring: 'correct',
    worksWith: 'Every question type, including typed answers and pick all that apply',
  },
}

export const GAME_TEMPLATE_LIST: GameTemplateInfo[] = Object.values(GAME_TEMPLATES)

/**
 * Whether this version of the app knows a game template. A game saved by another version (a
 * newer template, or one from an unmerged branch on a shared database) can name one it doesn't.
 */
export function isKnownTemplate(id: string): id is GameTemplateId {
  return Object.hasOwn(GAME_TEMPLATES, id)
}

/** The template to show and play a game as: its own, or Quiz (which plays every question). */
export function playableTemplate(id: string): GameTemplateId {
  return isKnownTemplate(id) ? id : 'quiz'
}

/** A game's template info, never undefined (an unknown template shows as Quiz). */
export function templateInfo(id: string): GameTemplateInfo {
  return GAME_TEMPLATES[playableTemplate(id)]
}
