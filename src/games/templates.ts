import type { GameTemplateId } from '@/lib/types'

// Template metadata only, so the UI can list templates without loading Phaser.
// Keep in sync with the `game_template` enum in supabase/migrations.

export type GameTemplateInfo = {
  id: GameTemplateId
  name: string
  icon: string
  description: string
}

export const GAME_TEMPLATES: Record<GameTemplateId, GameTemplateInfo> = {
  'target-shoot': {
    id: 'target-shoot',
    name: 'Target Shoot',
    icon: '🎯',
    description: 'Tap the target with the right answer.',
  },
  'fish-catch': {
    id: 'fish-catch',
    name: 'Fish Catch',
    icon: '🐟',
    description: 'Catch the fish that swims with the right answer.',
  },
  'boat-race': {
    id: 'boat-race',
    name: 'Boat Race',
    icon: '⛵',
    description: 'Race the other boats. Right answers make you faster!',
  },
}

export const GAME_TEMPLATE_LIST: GameTemplateInfo[] = Object.values(GAME_TEMPLATES)
