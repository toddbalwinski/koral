-- Adds the Reef Runner game template.
-- Keep in sync with GAME_TEMPLATES in src/games/templates.ts.

alter type public.game_template add value if not exists 'reef-runner';
