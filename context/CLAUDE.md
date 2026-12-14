# Koral

Game platform for educators (grades 3–7; Virginia SOL-aligned bank): teachers turn worksheets into Phaser games; students join classes by code and play. Capstone project.

Stack: Vite + React 19 + TypeScript, Phaser 4 (lazy-loaded), Supabase (auth, Postgres + RLS).
Server grades answers (RPCs in supabase/migrations); scenes only emit `answer` events and wait for `answer-result`. See target-shoot scene as the reference.

## Workflow

- `main` is protected. Never push to it: create a branch, push it, and open a pull request. The one CI job,
  `CI checks` (typecheck, lint, format, tests, build, audit, database tests, generated types, smoke test), is the
  required check and must pass before merging; open a PR as a draft while still working (drafts skip CI), and
  request a teammate's review on every PR. The ruleset requires 0 approvals (it required 1 for 15 minutes on
  2026-12-10; see `report-evidence.md`). Never approve or merge on a teammate's behalf.
- Keep the PR small, fill in the template checklist, and update `context/` in the same PR.

## Commands

- `npm run dev` / `npm run build` (tsc -b + vite) / `npm run typecheck` / `npm run lint` / `npm test` (vitest) / `npm run format`
- Browser smoke test: `npm run e2e` (headless Chrome; needs Google Chrome or `CHROME_PATH`). Extend `e2e/supabase-mock.ts` when a
  screen calls a new table or RPC.
- Performance: `npm run perf` (headless Chrome, 4x CPU throttle, 60 s per game; needs Google Chrome or `CHROME_PATH`).
  A scene change must stay within 5% of its fps in `context/perf-baseline.md`.
- Hosted migration history: `node scripts/baseline-migrations.mjs <version>` prints SQL that records migrations up to `<version>` as applied (see known-issues).
- Database changes: add behavior checks to `supabase/tests/behaviors.sql` and run `DATABASE_URL=<empty db> npm run test:db` (CI runs it too).
- Before finishing any change: `npm run verify` (typecheck, lint, format:check, tests, build; CI runs these too).
- GitHub Actions minutes are shared by the whole class and limited: on 2026-12-11 the instructor said this team and
  one other had used 98% of the class's monthly budget in 5 days (audit in `context/known-issues.md`). Every push
  to a PR costs about 5 minutes. Run `npm run verify` (and `npm run e2e` / `npm run test:db` when you touch screens
  or the database) before pushing; push a PR when it's ready, not after every commit; batch small related changes
  into one PR; never push many branches at once (each opens a run); don't re-run a failed job without fixing it
  locally first. CI runs on pull requests and on `main` only. Actions are pinned to commit SHAs (Dependabot updates
  them monthly).
- Env: copy `.env.example` to `.env.local` (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY).

## Layout

- `src/app/` React UI (pages, components, hooks). `src/games/` Phaser code; must NOT import from `@/app`.
- `src/games/shared/` has constants (canvas size, font), the sound effects, the per-question clock, the juice kit
  (`juice.ts` plans, `juiceRunner.ts` plays them), `motion.ts` (`reducedMotion()`), and the art kit `art.ts` (one painted
  background per scene with `paintSea`, everything else in one atlas with `buildAtlas` and its `KIT` frames, and
  `addPromptPanel` / `addHud` for the shared prompt panel and HUD bar); scenes import from there
  instead of redefining them. Real art is Kenney CC0 sprites in `src/games/assets/kenney/` (bundled; copy in only the
  images a game uses, renamed, and add the pack to `CREDITS.md`); a game loads them in `preload()` (`shared/kenney.ts`: `loadArt(scene, names)`, `artKey(name)`). `src/lib/` Supabase access + shared types. `database.types.ts` is generated from the migrations (`npm run types:gen`; CI fails when it's stale).
- `supabase/migrations/` schema + RLS. Change schema via a new migration, then run `npm run types:gen` (with `DATABASE_URL` set to a database after `npm run test:db`) and commit the result. Generated types make every RPC argument non-null: pass `null` explicitly (cast, with a comment) rather than leaving a key out, since an omitted argument without a SQL default matches no function.

## Rules

- Pages are lazy per visitor (`App.tsx`): don't import `TeacherDashboard`, `StudentHome`, `LandingPage` or
  `SignInPage` eagerly from shared code, or they rejoin the main bundle (~450 kB; check `npm run build`).
- Phaser stays out of the main bundle: import `@/games/startGame` only from lazy code; UI uses `@/games/templates`. Modules the UI imports eagerly (`EventBus.ts`, `reef-world/plots.ts`, `sound.ts`) may only `import type` from `phaser`.
- Grades: `GRADE_LEVELS` (3-7) in `src/lib/types.ts`, mirrored by the `grade_level` checks on `classes`, `question_bank` and `teacher_questions`; grade pickers render from it.
- `QuestionSet` (src/lib/types.ts) is the contract between content and every game; validate with `parseQuestionSet()`.
- Question types: a question may carry `type`. None = multiple choice / true-false; `blank` = word-bank fill-in (a choice question whose prompt has `___`); `text` (typed word, 1-5 `answers`), `number` (typed, `answer` like "3/4" or the mixed number "4 1/2", compared by value; `answer_number()` in SQL and `parseNumber()` must agree) `multi` (pick all, `answerIndexes`), `order` (`items` in the right order) and `match` (`pairs`); order and match are answered with a list (`answer_list`) and shuffled by `get_game_for_play`. Only multiple choice, true/false and `blank` without a picture (`image`) play in the Phaser games (`playsInArcade()`), plus `text`/`number` in every arcade game but Reef Runner (`templateFits()`): `QuestionScene` skips drawing them and React's `TypedAnswerPanel` asks them over the canvas (`typed-question` / `typed-answer` events); the rest play in the React-only Quiz template (`QuizStage`), which `GamePlayer` also uses when a set no longer fits its arcade game (`templateFits()`). Grading rules live in `submit_answer()` and are mirrored by `src/lib/grading.ts`; change both together.
- A question's optional `explanation` reaches students only through `submit_answer()` (after a wrong answer, when answers are shown); keep it off the allow-list below.
- `get_game_for_play()` sends students each question rebuilt from an allow-list (`id`, `type`, `prompt`, `choices`, `lefts`, `image`, `imageAlt`). A new question field is hidden by default; only add it to the list if students may see it.
- Games extend `QuestionScene` (`src/games/shared/QuestionScene.ts`): implement `renderQuestion`, `dim`, `onCorrect`, `onWrong`, `revealCorrect`, `updateHud`, `showFinish`, build the screen in `create()`, and finish with `this.start()`. `onCorrect`/`onWrong`/`revealCorrect` receive an effect plan: play it with `this.juice.play(plan, { x, y, target, badgeIn, popup })`. Give each choice `this.numberBadge(...)` (keys 1-4), keep the prompt box above `juiceLayout().depth`, and skip ambient loops when `this.calm`. The base adds the first-question "Ready?" (off with `readyFirst = false`), keys 1-4 (off with `keyChoices = false`), the combo badge, and the timeout and finish effects. The base handles taps, the timer and timeout (-1), retry, scoring, points, lives, endless rounds, and finishing. A scene that paces questions itself overrides `beginQuestion` / `advance` / `retry` (see reef-runner).
- New game template (Phaser): a migration with `alter type public.game_template add value '<id>'` (alone in its own file), then regenerate `database.types.ts`, `templates.ts`, `startGame.ts` SCENES (typed `ArcadeTemplateId`), a cover in `GameCover.tsx`, and a scene extending `QuestionScene` (fish-catch is the smallest; boat-race shows the performance pattern: generate textures once with the art kit (a painted background plus one atlas; avoid extra full-screen layers), tile sprites for water, pooled effects, reduced-motion support, rules in a tested helper).
- Games never see answers. Shuffling (`src/lib/shuffle.ts`) is done in `GamePlayer`; grading always uses the original choice index.
- Timer / speed bonus: scenes get `GameOptions` ({timeLimitSeconds, speedBonus}, plus Reef Runner's lives/endless/bestPoints) via `startGame`; they time each question with `src/games/shared/questionClock.ts` and send `elapsedMs` (and choice -1 on timeout) in the `answer` event. Points are computed server-side in `submit_answer()`; `src/lib/scoring.ts` mirrors the formula for teacher previews, so change both together. Likewise `finish_play()` sets stars and pays coins, mirrored by `src/lib/stars.ts` and `src/lib/coins.ts`; nothing but the security-definer functions writes `coin_ledger`. Shop prices live in `cosmetic_items` (charged by `buy_cosmetic()`) and `src/lib/cosmetics.ts`; a test fails if they differ. Scenes apply cosmetics with `cosmeticLook(this.options.cosmetics, slot)` and only change colors.
- Reef Runner rules (only that template; `settingsForTemplate()` stores them off for others): `lives` (null = off), `endless` (answers carry `round`; `play_answers` is keyed by session, question, round), and a streak bonus of +500 per answer already in the streak (max +2000), added in `submit_answer()` and mirrored by `answerPoints({ streak })`. With lives, 5 in a row earns a shield that absorbs the next wrong answer (`play_answers.shielded`). Every template: every fifth answer is a Big question worth double (`answerPoints({ big })`, `isBigQuestion()`). Timed games (not Reef Runner): 3 right in a row earns slow-mo, 1.5x time on the next question (`result.slowmo`, `SLOWMO_FACTOR`; scenes read `this.timeLimitSeconds()`, never `options.timeLimitSeconds`, for the current limit). Lives and endless are generic in `QuestionScene`; the streak bonus and lives enforcement are server-side and Reef Runner only. It never has a timer: only the first gate (and a gate replayed after a failed save) pauses on "Ready?"; later gates keep moving and take the reading time longer to arrive, and the speed bonus starts after it.
- Game feel: scenes get effects from `effectPlan(event, comboTier(streak), reducedMotion())` and play them with
  `createJuice(scene)`. Only `juiceRunner.ts` may shake the camera or emit particles, and only `motion.ts` reads
  `prefers-reduced-motion` (a test enforces both). Numbers come from `context/game-design.md` §4.
- Answer labels on targets (fish, bubbles, signs) go through `fitLabel(text, box | boxes)` in
  `src/games/shared/fitLabel.ts`: it wraps onto up to 3 lines and scales only as needed so the whole answer shows
  as big as the target allows. Never `maxLines` (Phaser drops the extra lines, so "(7 × 10) + (7 × 8)" and
  "(7 × 10) + (7 × 18)" look the same) and never one squeezed line. Give round targets two boxes (wide and short,
  narrow and tall) and keep the box clear of eyes and badges; check with the perf harness's `long=1`.
- Reading options: game text uses `fontFamily: gameFont()` (never a fixed font) so the player's reading font
  applies; strong colours are handled by `QuestionScene`. Fonts are bundled; the CSP (`vercel.json`, mirrored in
  `public/_headers`) allows no third-party scripts, fonts or styles, so add any new origin there.
- Sound: `src/games/sound.ts` synthesizes effects with Web Audio (`playSound('correct')` etc.) and each game's music (`startMusic(musicTheme(sceneKey))`, started and stopped by `QuestionScene`); mute state lives there and in localStorage and covers both. The question clock ticks for a timer's last 3 s.
- True/false is a normal two-choice question with exactly `['True','False']` (`isTrueFalse()` in `questionSet.ts`); shuffling skips it.
- A scene with a timer or answers must handle both `answer-result` for a normal tap and for a timeout (chosenIndex -1); see the fish-catch scene.
- Question bank: SOL topics name their strand, e.g. `Percents (SOL 6.NS)`; the questions are original, never copied from VDOE released tests (their licence covers Virginia educators' own classroom use, not a shared bank). `practiceTest()` in `questionBank.ts` builds the SOL practice test.
- Question bank: content is data, not app code. Edit `content/question-bank/*.mjs` (append new questions at the END of a topic so slugs stay stable), run `npm test` (validates limits, duplicates, arithmetic answers), then `npm run bank:build -- <new migration timestamp>` (required; the initial seed is never regenerated) and apply the generated migration. The bank is teacher-read-only via RLS because it contains answer keys.
- Phaser teardown: `PhaserGame` re-measures the canvas shortly after creating a game. Phaser removes a destroyed game's canvas a frame late, so a replacement game (StrictMode in dev, "Play again") can otherwise read taps at the wrong position.
- Reef World (`src/games/reef-world/`) is not a game template: no enum value, not in `SCENES`, no `QuestionScene`. React boots it with `startReefWorld` (lazy, via `ReefWorld.tsx`) and talks over the EventBus: `world-live` (items, lit plots, selection, your fish; no restart) in, `item-selected`/`plot-selected`/`spot-selected`/`fish-moved`/`tour-stop`/`photo-taken` out. Changing anything else in `ReefWorldData` restarts it, so pass it stable references (memoized lists, no `?? []` inline). Clean up scene listeners on both `shutdown` and `destroy` (`game.destroy()` only fires `destroy`). Every placeable catalogue item needs art in `buildings/` (a test enforces it), and a building's shop icon is a picture of that art in `public/reef/<id>.png` (re-run `node scripts/reef-icons.mjs` after building the perf harness when art changes); draw around (0, 0), level 2/3 add detail, `idle()` must be still when `reduced`. Game code imports only pure `@/lib` modules (`avatars.ts`, not `avatarsApi.ts`), so the Supabase client stays out of scenes and the perf harness.
- The reef picture (`ReefScene`) is made of the world's own art: `public/reef/picture/` and
  `src/app/components/reef/sprites.json`, written by `scripts/reef-picture.mjs`. Re-run it (after building the perf
  harness) when reef world art changes or an item is added; a test fails when a picture is missing.
- Admins: server checks live in `admin_*()` functions (`admin_check()`), never in RLS policies. An RPC a student's page
  calls on load must work in a read-only transaction (an admin viewing as them); see architecture.md, Admins.
- Pausing a game is `paused` on `GameStage` (Phaser's own `game.pause()`), so a scene needs nothing for it. A new game
  template needs `howToPlay` in `templates.ts`: the Start screen and "?" show it.
- Student names: anything classmates (or a projector) see uses `classmate_name()` in SQL ("First L.", or "A classmate"
  when flagged), mirrored by `classmateName()` in `src/lib/names.ts`; only teachers' roster/profile views show full
  names. A new per-student table must cascade from `profiles` so account deletion stays complete (see `context/privacy.md`).
- Walkthrough: `Tour` spotlights elements by `data-tour="<target>"`; the steps live in `tourSteps.ts`. When you move or
  rename a part of the teacher pages or student home, keep its `data-tour` attribute (the smoke test walks both tours).
- Teacher-only labels (set `subject`/`tags`) are `game_content` columns, never question-set JSON: `get_game_for_play()`
  passes every set-level JSON key to students. Saved questions (`teacher_questions`) hold answer keys: students never
  read them; shared ones are readable by every teacher.
- Practice plays (`play_sessions.practice_ids`) are excluded from teacher results and leaderboards (`listPlaySessions` filters them; `{ practice: true }` returns only them, for the student profile).
- Unit-test pure logic in `src/lib/*.test.ts`; mock `@/lib/supabase` when importing modules that use it.
- Migrations can be checked locally against a throwaway Postgres with a stubbed `auth` schema (`auth.uid()`, `auth.users`, roles `anon`/`authenticated`).
- Hosted Supabase: the `Deploy database` workflow runs `supabase db push` when migrations land on `main` (the
  `SUPABASE_DB_URL` secret is set since 2026-12-10), so don't apply them by hand; check the run instead. If it fails,
  apply with `supabase db push` or the MCP `apply_migration` tool, which record them in the history; SQL pasted in the
  editor doesn't. Note what's applied in `context/known-issues.md`.
- Edge functions live in `supabase/functions/` (Deno, not linted or type-checked by CI; run `npx deno check --node-modules-dir=none index.ts` in the function's folder and delete the `deno.lock` it leaves). `draft-questions` must call `claim_worksheet_draft()` before spending API credit, gives it back with
  `release_worksheet_draft()` (service role only) when the call yields nothing, and marks it done with
  `finish_worksheet_draft()` when it works. The limits (one at a time, per hour, per day, site-wide per minute) live
  only in `worksheet_draft_limits()`; the upload panel reads them through `worksheet_draft_allowance()`.
- A worksheet draft runs in `src/lib/worksheetJob.ts` (one per tab, outside React) so the teacher can close the panel
  and keep working; `WorksheetJobToast` shows it on every teacher page (portalled into an open modal dialog, since a
  modal makes the page inert) and says when it's done. A place that can show a finished draft registers with
  `registerReviewTarget()`.
- Never put secrets in `VITE_*`. Any AI provider key belongs in a Supabase edge function secret. `draft-questions`
  tries providers in order (`providers.ts`: Gemini, Groq, OpenRouter, Cerebras, Claude; each only with its key),
  falls through busy or failing ones, and logs every call in `ai_calls` (service role only). Per-game question
  kinds, answer lengths, the prompt and the JSON schema live in `supabase/functions/_shared/drafting.ts`, which the
  app imports by path to check replies: change it, not copies (`src/games/drafting.test.ts` keeps it in step with
  `GAME_TEMPLATES` and `LIMITS`). A new game template needs a profile there. Deno tests:
  `npx deno test --no-config supabase/functions/draft-questions/draft_test.ts`.
- Demo mode: `npm run demo` serves the app on the e2e mock (`?demo&as=teacher|student`), shared across tabs through
  localStorage, with a demo bar to switch roles and reset (`context/demo.md`). A new table or RPC the demo uses
  needs the mock too; mark read-only RPCs in `READ_ONLY_RPCS` so reading never reloads the other tabs.

Start with [README.md](README.md) in this folder: it indexes status, changelog, architecture, roadmap, backlog, and known issues, and says how to keep them current.
