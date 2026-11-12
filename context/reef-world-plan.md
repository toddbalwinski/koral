# Reef World Implementation Plan

> **Status: done.** All 16 tasks shipped together in PR #46 (`reef-world-data`, merged 2026-11-12) rather than as
> five PRs; see the changelog entry. Kept for the reasoning behind each step; the checkboxes below were not ticked
> as work went.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the flat 400x200 SVG class reef with a large explorable Phaser world where students swim an avatar and place themed buildings on district plots.

**Architecture:** A new Phaser scene (`src/games/reef-world/`) is lazy-loaded by `ReefPage` and fed pure data from `src/lib/reefWorld.ts` (districts, plots, caps, movement math). The server stays the authority: new migration extends `reef_catalog`/`reef_items`, replaces `buy_reef_item`/`move_reef_item` with plot-aware versions, and adds avatars, last-seen and a pause flag. Delivered as 5 PRs; main works after each.

**Tech Stack:** Vite + React 19 + TS, Phaser 4 (lazy), Supabase Postgres + RLS, vitest, `npm run e2e` / `npm run perf` / `npm run test:db`.

**Spec:** `context/reef-world-design.md`

## Global Constraints

- `main` is protected: one branch + PR per delivery group; PR template filled; `context/` updated in the same PR.
- Before finishing any task: `npm run typecheck && npm run lint && npm run format:check && npm test`.
- `src/games/` must not import `@/app`; Phaser only via lazy import from `ReefPage`.
- The world is NOT a game template: no `game_template` enum value, not in `SCENES`/`ArcadeTemplateId`, does not extend `QuestionScene`.
- Only `src/games/shared/motion.ts` reads reduced-motion (`reducedMotion()`); camera shake and particle emitters only in `juiceRunner.ts` (a test enforces it). The world uses no shake and no emitters: bubbles/plankton are pooled sprites + tweens.
- All art drawn in code (generated textures); no image assets.
- DB changes: new additive migration, update `src/lib/database.types.ts`, add checks to `supabase/tests/behaviors.sql`, extend `e2e/supabase-mock.ts`. Nothing but security-definer functions writes `coin_ledger`.
- World ~6000 x 3000 units, 8 districts around Home Reef; per-student cap 8; class cap `clamp(5 x enrolled, 40, 200)`; prices 15-100 coins, large buildings 150-250; item levels 1-3; `REEF_THRESHOLDS` (12 tiers) unchanged.
- Avatar: species in {tang, clownfish, pufferfish, angelfish}, pattern in {plain, stripes, spots}, accessory from a fixed list, free of charge; name tags first names only.
- Perf: new baseline row in `context/perf-baseline.md`: 60 fps desktop, 30 fps under the 4x throttle; later scene changes stay within 5%.

## Review Focus

- Two students buy the same plot at once: one wins, the loser gets a clear error and is not charged (Task 2).
- Teacher pauses the reef while a student is mid-placement: purchase rejected, no charge (Task 2).
- Student leaves/is removed (`owner_id` null): their buildings stay, tag says "a student who left", refund path still works (Tasks 2, 9).
- Class of 1 and class of 100: cap floor 40 and ceiling 200 hold in SQL and TS (Tasks 1, 2).
- Keyboard-only + reduced-motion player can reach and buy every building from the list view (Task 6, 9).
- No WebGL / very slow device: falls back to list + SVG reef instead of a blank page (Task 7).
- Migrated old items land inside Home Reef bounds and never overlap a plot (Task 2).

---

## PR 1: Data and migration (no visible change)

### Task 1: World data module

**Files:**

- Create: `src/lib/reefWorld.ts`, `src/lib/reefWorld.test.ts`

**Interfaces:**

- Produces: `WORLD_WIDTH = 6000`, `WORLD_HEIGHT = 3000`; `type DistrictId = 'home'|'coral-gardens'|'sports-cove'|'wellness-grotto'|'arts-reef'|'cafe-row'|'wreck-yard'|'kelp-forest'|'deep-trench'`; `type PlotSize = 'small'|'medium'|'large'`; `type Plot = { id: string; district: DistrictId; size: PlotSize; x: number; y: number }`; `DISTRICTS: { id: DistrictId; name: string; x: number; y: number; w: number; h: number; palette: {top:number;bottom:number;ground:number} }[]`; `PLOTS: Plot[]`; `districtAt(x:number,y:number): DistrictId`; `classCap(enrolled:number): number`; `STUDENT_CAP = 8`.

- [ ] **Step 1: Write failing tests** in `reefWorld.test.ts`: `classCap(1) === 40`, `classCap(10) === 50`, `classCap(100) === 200`; every plot lies inside its district rectangle; plot ids unique; each non-home district has at least 2 small, 1 medium, 1 large plot; `districtAt` of each plot centre returns its district; district rectangles don't overlap and fit in the world.
- [ ] **Step 2: Run** `npx vitest run src/lib/reefWorld.test.ts`; expect FAIL (module missing).
- [ ] **Step 3: Implement** the module. Layout: Home plaza centred at (3000,1500); the other 8 districts in a ring around it. Plot ids `"<district>-<n>"`.
- [ ] **Step 4: Run** the test; expect PASS.
- [ ] **Step 5: Commit** `feat: reef world data (districts, plots, caps)`.

### Task 2: Migration, types and database behaviour tests

**Files:**

- Create: `supabase/migrations/20261111000009_reef_world.sql`
- Modify: `src/lib/database.types.ts`, `supabase/tests/behaviors.sql`, `src/lib/reef.ts` (catalog), `src/lib/reef.test.ts`

**Interfaces:**

- Consumes: `PLOTS`/`DISTRICTS` from Task 1 (seed must match; test below).
- Produces (SQL): table `reef_plots(id text pk, district text, size text, x smallint, y smallint)`; `reef_catalog` gains `size text` (`small|medium|large`), `district text`; `reef_items` gains `plot_id text references reef_plots(id)` (unique where not null per class: `unique (class_id, plot_id)`), x/y checks widened to 0..6000 / 0..3000; `student_avatars(student_id uuid pk references profiles, species text, colour text, pattern text, accessory text)`; `reef_last_seen(student_id uuid, class_id uuid, seen_at timestamptz, pk(student_id,class_id))`; `classes.reef_paused boolean default false`; `buy_reef_item(target_class uuid, item_id text, at_x integer, at_y integer, on_plot text default null) returns integer`; `move_reef_item(reef_item uuid, at_x integer, at_y integer, on_plot text default null)`; `set_reef_paused(target_class uuid, paused boolean)` (teacher of class only); `class_reef_items` returns `plot_id`.
- TS: `ReefCatalogItem` gains `size: PlotSize; district: DistrictId`; `REEF_PER_STUDENT = 8`.

- [ ] **Step 1: Write failing DB behaviours** in `behaviors.sql` (style of the existing reef block): (a) buy on a free plot of the right size charges once; (b) second buyer on the same plot fails with "That spot is taken." and balance is unchanged; (c) large item on a small plot fails; (d) paused class rejects buy/move with no charge; (e) 9th item for a student fails; class cap uses `least(greatest(5 * enrolled, 40), 200)`; (f) student reads/writes only own `student_avatars` row, teacher reads their class students'; (g) old items end up inside the Home district bounds; (h) refund via `remove_reef_item` unchanged for plot items.
- [ ] **Step 2: Run** `DATABASE_URL=<empty db> npm run test:db`; expect FAIL.
- [ ] **Step 3: Write the migration.** Seed `reef_plots` from `PLOTS` (generate the INSERT with a one-off script, not by hand). Add ~28 new catalog rows (ids, kind `decor`/`creature`, sizes, districts, prices and unlock tiers per spec §3; large = 150-250 and unlock >= 9). Existing 15 items get a district. Existing `reef_items` positions: `x = 2700 + x*0.75`, `y = 1350 + y*0.75` (inside Home). Replace both functions (`create or replace`), keeping lock-on-class, `reef_spender` checks, ledger writes and error style. `reef_paused` is checked in `reef_spender`.
- [ ] **Step 4: Update** `database.types.ts` and `reef.ts` (new fields, caps); extend `reef.test.ts` so the catalog-vs-migration-seed test also checks `size`/`district`, and add a test that `PLOTS` equals the migration's `reef_plots` rows.
- [ ] **Step 5: Run** `npm run test:db` and `npm test`; expect PASS.
- [ ] **Step 6: Commit** `feat: reef world schema, plot-aware purchases, caps`.

### Task 3: Client API and e2e mock

**Files:**

- Modify: `src/lib/classes.ts`, `src/lib/reef.ts` (`ReefPlacement` gains `plotId: string | null`), `e2e/supabase-mock.ts`; Create: `src/lib/avatars.ts`, `src/lib/avatars.test.ts`

**Interfaces:**

- Produces: `buyReefItem(classId, itemId, spot?, plotId?)`, `moveReefItem(id, spot, plotId?)`, `setReefPaused(classId, paused): Promise<void>`, `getMyAvatar(): Promise<Avatar|null>`, `saveMyAvatar(a: Avatar): Promise<void>`, `listClassAvatars(classId): Promise<(Avatar & {studentId:string; firstName:string})[]>`, `touchReefSeen(classId): Promise<void>`; `type Avatar = { species; colour: string; pattern; accessory: string|null }`; `validAvatar(a: unknown): a is Avatar` in `avatars.ts` (rejects unknown species/accessory, bad hex colour).

- [ ] **Step 1: Failing test** `avatars.test.ts`: `validAvatar` accepts a good avatar; rejects unknown species, unknown accessory, `"red"` as colour, extra free-text field.
- [ ] **Step 2: Run** it; expect FAIL. **Step 3: Implement** `avatars.ts` + the API wrappers and mock RPCs/tables. **Step 4: Run** `npm test && npm run e2e`; expect PASS (existing smoke unchanged).
- [ ] **Step 5: Commit** `feat: reef world client api and avatar validation`. Open PR 1.

---

## PR 2: The world scene (empty but beautiful)

### Task 4: Entry point, hosting and WebGL gate

**Files:**

- Create: `src/games/reef-world/startReefWorld.ts`, `src/games/reef-world/ReefWorldScene.ts`, `src/app/components/ReefWorld.tsx`
- Modify: `src/app/pages/ReefPage.tsx`, `src/games/index.ts`

**Interfaces:**

- Produces: `startReefWorld(parent: HTMLElement, data: ReefWorldData): Game`; `type ReefWorldData = { items: ReefPlacement[]; water: string; avatar: Avatar|null; classmates: ClassAvatar[]; lowDetail: boolean }`; `ReefWorldScene.KEY = 'reef-world'`; component `<ReefWorld data onItemSelect onPlotSelect />` lazy-imports `startReefWorld` and calls `game.destroy(true)` on unmount (re-measure canvas like `PhaserGame.tsx`).
- Fallback: `webglAvailable(): boolean` in `src/lib/capabilities.ts`; when false `ReefPage` keeps today's SVG `ReefScene` + shop list.

- [ ] **Step 1: Failing test** `capabilities.test.ts` with a stubbed canvas: `webglAvailable()` false when `getContext` returns null, true otherwise.
- [ ] **Step 2-4:** implement, run test, then manually run `npm run dev` and confirm `/reef/<id>` renders a blank sea canvas and destroys cleanly on navigation (StrictMode double mount shows one canvas).
- [ ] **Step 5: Commit** `feat: reef world scene host with webgl fallback`.

### Task 5: Districts, parallax and lighting

**Files:**

- Create: `src/games/reef-world/textures.ts` (generated textures: gradient, silhouettes, sand, kelp, rays), `src/games/reef-world/layers.ts`
- Modify: `ReefWorldScene.ts`

**Interfaces:** `buildWorldTextures(scene: Scene): void` (idempotent, once per game); `createLayers(scene, water: string, lowDetail: boolean): { update(camX:number, camY:number, t:number): void }`.

- [ ] **Step 1: Failing test** `layers.test.ts` for the pure parallax helper `parallaxOffset(camX:number, factor:number): number` (factor 0 = fixed, 1 = moves with world) and `districtTint(water:string, district:DistrictId): number`.
- [ ] **Step 2-4:** implement and verify: 3 parallax layers, per-district ground/palette from `DISTRICTS`, 4 water themes change lighting, light shafts as tinted tile sprites (no emitters); `lowDetail` drops parallax layers 2-3 and shafts.
- [ ] **Step 5: Commit** `feat: reef world districts, parallax and water themes`.

### Task 6: Swimming, camera, input

**Files:**

- Create: `src/games/reef-world/swim.ts`, `swim.test.ts`, `src/games/reef-world/input.ts`
- Modify: `ReefWorldScene.ts`

**Interfaces:**

- Produces: `stepFish(s: FishState, intent: {dx:number;dy:number;dash:boolean}, dtMs: number): FishState` where `FishState = {x;y;vx;vy;facing:1|-1}`; world-bounded, smooth acceleration, drift on release, dash = speed x2 for 400 ms with cooldown 1200 ms; `cameraTarget(f: FishState): {x;y;zoom}` with look-ahead and speed zoom-out; `createInput(scene): { read(): {dx;dy;dash}; destroy(): void }` supporting WASD/arrows, Space, virtual joystick, tap-to-swim.

- [ ] **Step 1: Failing tests** `swim.test.ts`: stays inside world; no input -> velocity decays to <1 unit/s within 2 s; dash during cooldown ignored; diagonal speed not faster than straight; camera zoom within [0.8,1].
- [ ] **Step 2-4:** implement and run. Camera follows with `lerp`, no shake. Dash trail = pooled bubble sprites via tween, skipped when `reducedMotion()`.
- [ ] **Step 5: Commit** `feat: swimming, camera and input`.

### Task 7: Ambient life, low-detail auto mode, perf baseline

**Files:**

- Create: `src/games/reef-world/ambient.ts`, `ambient.test.ts`, `src/games/reef-world/frameGuard.ts`
- Modify: `scripts/` perf harness config (see `npm run perf` runner), `context/perf-baseline.md`

**Interfaces:** `ambientBudget(lowDetail: boolean, reduced: boolean): { fish:number; bubbles:number; plankton:number }` (reduced -> near zero); `createFrameGuard(onSlow: () => void): { tick(dtMs:number): void }` fires `onSlow` once when the 60-frame average > 40 ms; per-district scripted schools/rays/turtles/jellyfish; only objects within camera bounds +20% animate; all pooled.

- [ ] **Step 1: Failing tests:** `ambientBudget(true,false)` < `ambientBudget(false,false)` on every field; reduced -> all <= 2; guard fires once after 60 slow frames and never on 60 fast ones.
- [ ] **Step 2-4:** implement; wire `onSlow` to switch the scene to low-detail live. Add a `reef-world` case to the perf harness and run `npm run perf`; record fps in `perf-baseline.md` (must be >= 30 fps throttled).
- [ ] **Step 5: Commit** `feat: reef world ambient life and perf guard`. Open PR 2.

---

## PR 3: Avatar

### Task 8: Fish drawing and customizer

**Files:**

- Create: `src/games/reef-world/fish.ts` (`drawFishTexture(scene, avatar: Avatar): string` returns texture key, cached by avatar hash), `src/app/components/AvatarEditor.tsx`, `AvatarEditor.test.tsx`
- Modify: `ReefWorld.tsx`, `ReefPage.tsx`

**Interfaces:** `avatarKey(a: Avatar): string` (pure, stable); `<AvatarEditor value onSave />` shows species, colour swatches (8), pattern, accessory (incl. none), with an SVG preview; saves via `saveMyAvatar`.

- [ ] **Step 1: Failing tests:** `avatarKey` equal for equal avatars, differs per field; editor renders every species/pattern/accessory option as a labelled radio and calls `onSave` with a `validAvatar` value; keyboard-only operable.
- [ ] **Step 2-4:** implement; first visit opens the editor with a random default; the swimmer and classmates' ambient fish use `drawFishTexture`, name tag = first name only (hidden when teacher toggle set).
- [ ] **Step 5: Commit** `feat: reef avatars and customizer`. Open PR 3.

---

## PR 4: Plots, buildings, catalog

### Task 9: Plot rendering and placement flow

**Files:**

- Create: `src/games/reef-world/plots.ts`, `plots.test.ts`, `src/app/components/ReefBuildList.tsx`
- Modify: `ReefWorldScene.ts`, `ReefPage.tsx`, `src/lib/reef.ts`

**Interfaces:** `freePlotsFor(item: ReefCatalogItem, placed: ReefPlacement[]): Plot[]` (right size, unoccupied); `canPlaceDecor(spot, item, placed): boolean` (inside its district, not on a building footprint); scene events `plot-selected(plotId)`, `item-selected(placementId)`; `<ReefBuildList>` is the accessible list view: every shop item and every placed building as buttons, so the shop is fully usable without swimming or WebGL.

- [ ] **Step 1: Failing tests:** `freePlotsFor` excludes taken plots and wrong sizes; `canPlaceDecor` rejects outside district and overlapping buildings; owner of `null` shows "a student who left" label helper `ownerLabel(p)`.
- [ ] **Step 2-4:** implement. Buy flow: pick item (list or card) -> matching plots glow -> tap plot (or "Pick a plot for me") -> `buyReefItem(..., plotId)`; server errors ("That spot is taken.", paused, caps) shown inline, state refreshed. Owner can move/upgrade; tapping any building opens its card.
- [ ] **Step 5: Run** `npm run e2e` (extend smoke: buy, place on a plot, balance drops) and commit `feat: reef plots and placement flow`.

### Task 10: Building art framework + Sports Cove and Wellness Grotto

**Files:**

- Create: `src/games/reef-world/buildings/index.ts` (registry), `buildings/sports.ts`, `buildings/wellness.ts`, `buildings/buildings.test.ts`

**Interfaces:** `type BuildingArt = { size: PlotSize; build(scene: Scene, level: 1|2|3): Phaser.GameObjects.Container; idle?(c, t:number, reduced:boolean): void }`; `BUILDINGS: Record<string, BuildingArt>`.

- [ ] **Step 1: Failing test:** every `reef_catalog` id in `REEF_CATALOG` that has a `district` has a `BUILDINGS`/`CREATURES` entry, and its `size` matches the catalog's (this test also guards Tasks 11-13).
- [ ] **Step 2-4:** implement basketball court, swim lanes, skate ramp, yoga studio, bubble spa, meditation garden; level 2/3 add detail (yoga: more mats, sunrise glow; court: lights, crowd). Screenshot at level 1-3 for each.
- [ ] **Step 5: Commit** `feat: sports cove and wellness grotto buildings`.

### Task 11: Arts Reef and Café Row. Same pattern as Task 10

Concert stage, painting studio, gallery; coffee reef café, bakery, ice cream cart (`buildings/arts.ts`, `buildings/cafe.ts`). Registry test from Task 10 must pass. Commit `feat: arts reef and cafe row buildings`.

### Task 12: Wreck Yard, Kelp Forest, Deep Trench; Home Reef and old items

Library, arcade, observatory, lighthouse, treasure vault in their districts (`buildings/misc.ts`), and port the 15 existing items from `ReefScene.tsx` `DRAWINGS` into Phaser art for Home/Coral Gardens (`buildings/creatures.ts`) using the same detail standard as the SVG redraw (shading, highlights, idle sway/swim). Registry test passes. Commit `feat: remaining districts and existing items in the world`.

### Task 13: Starter item and learning links

**Files:** Modify `src/lib/reef.ts`, migration `20261111000010_reef_starter.sql`, `behaviors.sql`, `ReefPage.tsx`, `src/app/pages/StudentHome.tsx` links.

**Interfaces:** `claim_reef_starter(target_class uuid, on_plot text) returns void` (once per student per class, free, small decor from a fixed list, counts toward caps); Arcade card -> `/class/<id>` games list; Library card -> practice/flashcards route (read existing routes, add no new ones).

- [ ] **Step 1: Failing DB behaviours:** starter claimable once; zero-coin student can claim; second claim fails; no ledger row.
- [ ] **Step 2-4:** implement, run `npm run test:db`, `npm test`, `npm run e2e`.
- [ ] **Step 5: Commit** `feat: free starter item and arcade/library links`. Open PR 4 (may split per task 10-12 if review size demands).

---

## PR 5: Polish

### Task 14: Minimap, auto-swim, teacher tour

**Files:** Create `src/games/reef-world/minimap.ts`, `tour.ts`, `tour.test.ts`; modify `ReefWorldScene.ts`, `ClassReef.tsx`.

**Interfaces:** `tourRoute(districts: typeof DISTRICTS): {x:number;y:number;dwellMs:number}[]` visits every district once, ends at Home; `autoSwimTo(state, target): intent` used by minimap taps and "Take me to <district>". Teacher view: free camera (drag/WASD), tour button, existing remove-and-refund, fullscreen as today.

- [ ] Failing tests: route covers all 9 districts exactly once and returns to home; `autoSwimTo` reaches within 20 units without overshoot loops. Implement, verify, commit `feat: reef minimap, auto-swim and teacher tour`.

### Task 15: New-since-visit feed, photo mode, pause, name tags

**Files:** Create `src/lib/reefFeed.ts`, `reefFeed.test.ts`; modify `ReefPage.tsx`, `ClassDetail.tsx`/`ClassReef.tsx` (pause + name-tag toggles), `classes.ts`.

**Interfaces:** `newSince(items: ReefPlacement[], seenAt: Date|null): ReefPlacement[]`; `feedLine(p: ReefPlacement): string` ("Maya added a yoga studio"); photo mode: `scene.game.renderer.snapshot` of a UI-free frame downloaded as PNG; pause UI calls `setReefPaused`; students see "Your teacher has paused the reef" and a read-only world.

- [ ] Failing tests: `newSince` with null seenAt returns none (no flood on first visit); includes items created or upgraded after; `feedLine` uses first name only and "a classmate" when null. Implement, e2e covers pause banner. Commit `feat: reef feed, photo mode, pause and name tag toggle`.

### Task 16: Docs and final verification

- [ ] Update `context/status.md`, `changelog.md`, `architecture.md`, `game-design.md` §11, `perf-baseline.md`, `roadmap.md`; run the full check list plus `npm run build`, `npm run e2e`, `npm run perf`, `npm run test:db`; screenshots at phone, desktop and projector widths attached to the PR. Apply migrations to hosted Supabase (user step; use `scripts/baseline-migrations.mjs` only if history drifts). Open PR 5.

---

## Self-review notes

- Spec coverage: world/districts (T1,5), swimming (T6), avatar (T3,8), plots/catalog/levels (T2,9-12), starter (T13), learning ties (T13), feed/photo/pause/name tags (T15), fallback + low-detail (T4,7), data/migration (T2,3), tests/perf (T7,16), repo constraints (Global Constraints).
- Open risk: Task 12 art volume (about 30 pieces) dominates the effort; the registry test prevents shipping a catalog item without art.
- Not in this plan: live multiplayer, sound, coin collectibles (spec out of scope).
