// Phaser game code lives here: scenes, game configs, and game-specific assets.
// Games must not import from `@/app` — React mounts games, not the other way around.
// Shared types and the Supabase client come from `@/lib`.
//
// This barrel only exposes Phaser-free metadata. Import `@/games/startGame` and
// `@/games/EventBus` directly from lazily loaded code so Phaser stays out of the main bundle.
export { GAME_TEMPLATES, GAME_TEMPLATE_LIST } from '@/games/templates'
export type { GameTemplateInfo } from '@/games/templates'
