# Reef World: design spec

Status: draft for review, 2026-11-11. Replaces the flat 400x200 SVG class reef with a large explorable
underwater world. Builds on the reef shop (game-design §11, PR #45).

## Goal

A student swims a small fish around a large, beautiful, always-alive reef shared by their class.
Customization is mostly on the reef: districts of themed buildings (fish yoga studio, basketball
court, café, arcade...) unlocked with class stars and bought with the student's own coins. The
fish itself is only lightly customizable. Success: it looks and feels like a game world, runs
smoothly on school Chromebooks and a projector, and gives students a reason to keep earning
stars and coins by playing.

## Decisions (from brainstorming)

- Approach: a Phaser world scene (reuses the games' Phaser host, scene registry and perf harness).
  No realtime server: classmates appear as ambient saved-avatar fish, not live positions.
- Placement: districts with fixed plots (small / medium / large) plus loosely-snapped decor.
- Progression: the whole world is open from day one. Only buildings/items are gated (class stars
  unlock tiers, student coins buy and upgrade). Same loop as today.
- All art is drawn in code (generated textures, shapes, particles). No image assets.

## 1. The world

- About 6000 x 3000 world units. 8 districts around a central Home Reef plaza: Coral Gardens,
  Sports Cove, Wellness Grotto, Arts Reef, Café Row, Wreck Yard, Kelp Forest, Deep Trench.
- Each district has its own palette, lighting, and scripted ambient life (schools, rays, turtles,
  jellyfish), so an empty class reef still looks alive.
- `src/games/reef-world/ReefWorldScene.ts`. Layers back to front: water gradient, 3 parallax
  silhouette layers, district ground, plots and buildings (y-sorted), swimmer, foreground
  bubbles / light shafts / kelp.
- Only objects near the camera animate; everything is pooled.
- The SVG `ReefScene` stays only for shop-card icons and thumbnails. `ClassReef` (class page)
  shows a low-detail live view. `ReefPage` hosts the world.
- Water themes (deep, sunlit, twilight, glow-night) stay a whole-reef purchase and change lighting
  and ambient life in every district.

## 2. Swimming and the avatar

- Controls: WASD / arrows with smooth acceleration; touch joystick or tap-to-swim; Dash (Space /
  double-tap) leaves a bubble trail (cosmetic only).
- Camera follows with look-ahead, bounded to the world. Minimap shows districts; tapping a district
  name auto-swims there.
- Avatar: 4 species silhouettes (tang, clownfish, pufferfish, angelfish); free choices of body
  colour, pattern (plain / stripes / spots) and one accessory from a fixed list (no free text).
  One avatar per student, shared across their classes (`student_avatars`).
- Interaction: near a building shows its name; tapping opens its card (owner, level, upgrade / move
  for the owner). Decorative "enter" moments only (yoga fish stretch, ball bounces). No scoring.
- Classmates' saved avatars drift near their own buildings. Name tags show first names only.
- Teacher view: same world, free camera, auto-tour mode for the projector, existing
  remove-and-refund.
- Accessibility: fully keyboard-playable; reduced-motion disables shake, dash trails and most
  ambient animation; every building is reachable from a list view, not only by swimming.

## 3. Plots, buildings, catalog

- Plots are fixed per district, three sizes. A plot's size decides what can go on it. Faint sand
  outlines show where they are. Small decor snaps loosely within its district and cannot overlap
  buildings.
- About 40 items across the districts, priced 15-100 coins, large buildings 150-250. The 15 current
  items stay and move to fitting districts. Examples: basketball court, swim lanes, skate ramp;
  yoga studio, bubble spa, meditation garden; concert stage, painting studio, gallery; coffee reef
  café, bakery, ice cream cart; library, arcade, observatory, lighthouse, treasure vault.
- Unlocks keep the stars-per-student tiers (`REEF_THRESHOLDS`); large buildings need later tiers.
- Levels 1-3 as today; for buildings each level adds visible detail and animation (yoga studio:
  more mats, sunrise glow; court: lights, crowd).
- **Free starter:** each student gets one free small decor piece / personal "home burrow" plot so
  a student with 0 coins can build from the first visit.
- **Caps (fixed):** per student 8 placed items; per class 5 x enrolled students (floor 40,
  ceiling 200), not a flat number, so a full class can all place things.

## 4. Learning ties

- The Arcade building launches the class's assigned games; the Library opens flashcards /
  practice. The reef drives play instead of competing with it. Uses existing routes only.

## 5. Social and teacher controls

- **New since your last visit:** new or upgraded things pulse softly; a small feed lists recent
  additions ("Maya added a yoga studio"). Last-seen is stored per student per class.
- **Photo mode:** one button saves a clean screenshot (no UI).
- **Pause reef:** a teacher switch hides or locks the reef for students (e.g. during tests).
- **Name tags:** first names only; teacher toggle hides them on the projector.

## 6. Robustness

- Auto low-detail mode (fewer particles, no parallax) when frame rate is poor.
- If WebGL is unavailable, fall back to the list view plus the SVG reef so nobody is locked out.
- Perf budget: 60 fps desktop, 30 fps on the throttled harness; new baseline row in perf-baseline.md.

## 7. Data and migration

- New tables: `reef_plots` (static seed: district, size, position, shared by all classes);
  `student_avatars` (student_id, species, colour, pattern, accessory; students read/write own row,
  teachers read their classes' students); per-student per-class `reef_last_seen`; class
  `reef_paused` flag. All with RLS in the style of the existing reef tables.
- `reef_items` (the table; `class_reef_items()` is its read function) gains `plot_id` (null for free decor) and world coordinates.
- Catalog seed gains the new items (size, district, unlock tier). `buy_reef_item` /
  `move_reef_item` check plot size, plot free, the new caps, pause flag; atomic with the coin
  spend. `upgrade_reef_item` / `remove_reef_item` (refund) unchanged in behaviour.
- Existing placements keep their coordinates, scaled into Home Reef. Coin balances untouched.
  One additive migration, applied to hosted Supabase the same way as earlier ones.
- `src/lib/reef.ts` mirrors catalog, plots and caps; the existing catalog-vs-migration test is
  extended. District and plot data live in one typed module read by the scene and the tests.

## 8. Testing

- Unit: plot rules, caps formula, unlock tiers, catalog sync.
- Database behaviours: buy / plot conflict / refund / pause / avatar RLS.
- E2E smoke (existing Supabase mock): buy, place on a plot, swim.
- Perf harness baseline for the world scene; screenshots at phone, desktop and projector sizes.

## 9. Delivery (separate PRs, main stays working)

1. Data and migration, no visible change.
2. World scene: swimming, camera, districts, ambient life (empty but beautiful), low-detail and
   WebGL fallback.
3. Avatar and customization.
4. Plots, catalog and buildings, in batches by district; starter item; learning ties.
5. Polish: minimap, teacher tour, new-since-visit feed, photo mode, pause reef, docs.

## 10. Repo constraints this design must respect (from context/CLAUDE.md)

- `src/games/` must not import `@/app`; Phaser stays out of the main bundle (lazy import of the
  world scene only from `ReefPage`; UI uses a thin entry like `templates.ts`).
- The world is not a question game, so it does not extend `QuestionScene` and is not a
  `game_template` enum value (no enum migration, not in `SCENES` / `ArcadeTemplateId`). It gets
  its own small start function beside `startGame.ts`.
- Only `motion.ts` may read `prefers-reduced-motion` (use `reducedMotion()`), and a test restricts
  camera shake / particle emission to `juiceRunner.ts`. Ambient bubbles, plankton and dash trails
  therefore either go through the juice kit (new effect plans) or use sprites / tweens rather than
  particle emitters. Camera shake is dropped from the world (follow and zoom only).
- Perf: `npm run perf` baseline row for the world scene; later scene changes stay within 5%.
- DB changes: new migration, `database.types.ts`, checks in `supabase/tests/behaviors.sql`,
  `e2e/supabase-mock.ts` extended for new tables / RPCs, catalog-sync test extended.
- `main` is protected: each delivery PR is a branch, small, with `context/` (status, changelog,
  architecture, game-design §11, perf-baseline) updated in the same PR.

## Out of scope

Live multiplayer, sound, coin-giving collectibles (would break the learning-earned economy), free
text on avatars.
