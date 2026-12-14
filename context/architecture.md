# Architecture reference

How the pieces fit together. For rules and recipes see [CLAUDE.md](CLAUDE.md).

## Stack

Vite + React 19 + TypeScript (strict), Phaser 4 for games (lazy-loaded), Supabase for auth (Google
OAuth, PKCE), Postgres, and row level security. Tests: Vitest. CI: GitHub Actions (typecheck, lint,
format check, tests, build, `npm audit`; database behavior tests; browser smoke test).

## Code map

```
src/app/                 React UI
  pages/                 LandingPage, SignInPage, RoleChoicePage, TeacherDashboard (TeacherHome, TeacherSettings),
                         StudentHome, StudentSettings, ProgressPage, StudyPage, ReefPage, AdminPage (lazy in App.tsx)
  components/admin/      AdminOverview, AdminClasses (AdminClassEditor, PersonPicker), AdminPeople, AdminSearch
  components/settings/   SettingsSection, NameForm, SoundSwitch, DeleteAccount (both roles' Settings pages)
  components/teacher/    ClassDetail, GamesPanel, NewGameForm, EditGameForm (both use TemplatePicker and
                         GameSetupFields: presets, goal, More options, summary), DuplicateGameForm,
                         EditQuestionsForm, QuestionBuilder (full-screen editor, every question type: BuilderBar,
                         BuilderNav, BuilderMeta, QuestionCard, AddPanels; hooks useBuilderQuestions,
                         useBankSaver, useFocusLater; pure questionKinds and questionList in src/lib),
                         QuestionBankPicker, ResultsView, StudentsPanel, GameSettingsFields,
                         InsightsPanel, StudentProfile, ColumnChart. ClassDetail's parts: JoinCodeTile
                         (useJoinCode), ClassStatTiles, ClassSettings (useOptimisticToggle), ClassTabBar,
                         ClassTabContent; GamesPanel's: GameRow, GameEditors, GamePreview,
                         OrganizeGameForm, FolderField; ReefThumb (a class's reef on its home card); StudentProfile's:
                         ProfileTiles, ProfileGames, ProfileSections (useStudentProfile)
  components/student/    the student home's sections: HomeGreeting, PlayNextCard, ReviewCard, ClassCards
                         (ClassBanner), StudentClassPage (PlayCard), ClassReportCard, HomeSide (CoinsPanel, JoinClassForm), NewNameCard,
                         OpenGamePlayer, studentSubpage (reef shop, progress, study)
  components/            GamePlayer (overlay; GameStart, HowToPlay (pauses the game), GamePlayerBar, GameStage (PhaserGame or QuizStage), EndScreen card after a game; round state in useAnswerTally, useRoundFinish, useReadAloud), QuizStage
                         (the Quiz game, React only; its parts in components/quiz/, round state in useQuizRound,
                         rules in lib/quizAnswer.ts), ShopDialog, PhaserGame (mounts Phaser), LazyGamePlayer,
                         GameCover (cover art per template + Avatar), GameShelfBar (a game list's chips, sort and
                         folders; teacher and student), LeaderboardDialog, AppHeader, StatusScreen
                         ClassReef (the class reef panel; its parts in components/classReef/, state in
                         useReefSettings and useFullscreen)
                         Tour + tourSteps (first-visit walkthrough; targets are data-tour attributes)
  hooks/                 useSession, useAsync (reports failed loads), useQuestionSetDraft; the student home's
                         useStudentGames (its data), useGameLauncher (opens a game, follows /play/<id>),
                         useShopActions; useTour, useGameSort
  router.ts              tiny history-API router: usePath, navigate, match; components/Link.tsx
src/games/               Phaser code (must not import from src/app)
  EventBus.ts            typed events between scenes and React
  startGame.ts           boots a scene for a template
  templates.ts           template metadata for the UI (no Phaser import)
  shared/                QuestionScene (base class for games), constants, questionClock (timer + elapsed time),
                         juice.ts + juiceRunner.ts (effect plans and their Phaser runner), motion.ts (reduced motion)
  sound.ts               synthesized sound effects + mute state
  target-shoot/, fish-catch/, boat-race/, reef-runner/, bubble-pop/, pearl-drop/, angler-light/, reef-defense/, puffer-launch/   the nine scenes (pearl-drop, angler-light, reef-defense and puffer-launch have their rules in pearls.ts / angler.ts / defense.ts / launch.ts; puffer-launch also has art.ts, its canvas-painted textures, and tutorial.ts, its first-play flag, and is the only scene with physics: Matter, set in its own scene config) (boat-race also has race.ts, its pacing rules)
  reef-world/            the explorable class reef (not a game template): ReefWorldScene + startReefWorld (lazy),
                         layers (sea, ridges, shafts, water themes), swim + input (movement, keys/touch/tap),
                         ambient (pooled life) + frameGuard (auto low detail), plots (pure placement rules),
                         placed (shelves, buildings, selection), tour, fish (avatar textures),
                         buildings/ (art registry: every catalogue item drawn, levels 1-3, idle motion), types
src/lib/                 Supabase access, types, and pure logic (each with tests where it matters)
  games.ts classes.ts profiles.ts questionSets.ts questionBank.ts results.ts   data access
  play.ts                PlayRound: studentRound (server) and previewRound (local)
  questionSet.ts questionSetDraft.ts   validation (per question type), playsInArcade/templateFits, editor state
  grading.ts             grading per question type (gradeAnswer, numbers, typed words); mirrored by submit_answer
  classSummary.ts        the one-line finding on a teacher's class page
  gameShelf.ts folders.ts   folders, archive, pins, labels and sorting (teacher), To do and Finished (student)
  studentMarks.ts           a student's own folders, pins and archive
  classReport.ts         a student's progress in one class
  gameFacts.ts           the start screen's facts about a game
  viewAs.ts adminApi.ts  an admin viewing as someone (the request header), and the admin page's calls
  insights.ts            students needing help, weekly progress, wrong answers, a student's questions
  csv.ts questionImport.ts   CSV in/out; spreadsheet rows to draft questions
  speech.ts              read-aloud (browser speech synthesis)
  images.ts              question pictures: upload to the question-images bucket, public URL
  reef.ts                class reef items and thresholds (mirrors class_reef_average / reef_items_for)
  reefWorld.ts           the world's layout: districts, plots, caps (mirrors reef_districts / reef_plots)
  avatars.ts avatarsApi.ts fishShapes.ts   fish looks (pure), their reads/saves, and the shared fish drawing
  reefFeed.ts capabilities.ts   "new since your last visit"; webglAvailable()
  errorReporting.ts paging.ts   error reports to client_errors; allPages() for queries past 1000 rows
  shuffle.ts scoring.ts gameSettings.ts dates.ts   pure helpers
  gamePresets.ts         difficulty presets, goals, and the form's summary sentence (game-design §8-§10)
  stars.ts               stars per play (game-design §5); mirrored in SQL by finish_play (node R2)
  coins.ts cosmetics.ts shop.ts   coins per play (mirrors finish_play), shop catalogue (mirrors cosmetic_items)
  assignments.ts attempts.ts   Completed / Late / Goal not met yet; a play's answers question by question
  review.ts badges.ts    today's review and streaks; badges
  names.ts               classmateName() (mirrors classmate_name())
  worksheetImport.ts     reads a PDF's text (unpdf, lazy), calls draft-questions, checks the reply per game
  retry.ts display.ts    answer retries on flaky Wi-Fi (about 2 min); reading font and strong colours
  database.types.ts      generated from the migrations (npm run types:gen; CI checks it)
supabase/migrations/     schema, RLS, RPCs, seed data (apply in filename order)
content/question-bank/   source of the question bank (see below)
supabase/functions/      draft-questions (Deno edge function: index.ts serves; request.ts reads the request, chain.ts/providers.ts call
                         providers, usage.ts keeps the ai_calls log); _shared/drafting.ts (game profiles, prompt, schema; the app imports it too)
supabase/tests/          behaviors.sql, stub_auth.sql, concurrency.sh
supabase/seed/           fake-class.sql / fake-class-remove.sql (25 fake students for a live click-through)
e2e/                     smoke.mjs + supabase-mock.ts (browser smoke test)
scripts/                 build-question-bank.mjs, test-db.sh, perf/ (frame-rate harness), baseline-migrations.mjs,
                         landing-shots.mjs, reef-icons.mjs, reef-picture.mjs (the reef picture's art)
```

## Data model (public schema)

| Table                                    | Purpose                                                                                                                                                                                                                                                                 |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `game_folders`                           | A class's folders of games (`name`, unique per class); `game_instances.folder_id` points here, `archived_at` puts a game away                                                                                                                                           |
| `student_folders`, `student_game_marks`  | A student's own folders, pins and archive (only they read them; cascade from `class_members`); teachers' marks are `game_instances.pinned`, `label`, `done_at`                                                                                                          |
| `admins`, `admin_log`                    | Who is an admin (by email), and what they did; no API access                                                                                                                                                                                                            |
| `profiles`                               | One row per user; `role` (teacher/student) is set once; `tours_seen`                                                                                                                                                                                                    |
| `teacher_invites`                        | Invite codes for new teachers: `code`, `created_by`, `expires_at`, `used_by`, `used_at`; a teacher reads only their own                                                                                                                                                 |
| `invite_attempts`                        | Wrong invite codes per account, for the limit; no API access                                                                                                                                                                                                            |
| `classes`                                | Owned by a teacher; `join_code`, `grade_level`, `leaderboard_enabled`                                                                                                                                                                                                   |
| `class_members`                          | Which students are in which class                                                                                                                                                                                                                                       |
| `worksheets`                             | Source material (unused so far; reserved for import/AI)                                                                                                                                                                                                                 |
| `game_content`                           | A teacher's question set as JSON; versioned (`archived_at`) so past plays keep their questions                                                                                                                                                                          |
| `game_instances`                         | A game assigned to a class: template, title, `reveal_answers`, shuffle flags, `speed_bonus`, `time_limit_seconds`, `due_at`                                                                                                                                             |
| `play_sessions`                          | One row per play: score, points, `stars` (0-3, null for practice), `practice_ids` (non-null = practice play), `content_id`                                                                                                                                              |
| `play_answers`                           | One row per answered question per round: exactly one of `chosen_index` (-1 = timed out), `answer_text` (typed), `chosen_indexes` (pick-all); correctness, points; key (session, question, round); time and points split (`elapsed_ms`, `speed_points`, `streak_points`) |
| `question_bank`                          | Built-in labelled questions (grade, subject, topic); readable by teachers only                                                                                                                                                                                          |
| `coin_ledger`                            | One row per coin award or purchase (game-design §6, §12): `first_correct` (+10 per question), `star_milestone` (+5 per level), `purchase` (minus the price, with `cosmetic_id`); read-only to students (own) and teachers (their students)                              |
| `client_errors`                          | Errors reported by the app (crashes, failed loads/saves): message, stack, url, user agent, user; insert-only for signed-in users, read in the SQL editor                                                                                                                |
| `reef_catalog`, `reef_items`             | Reef shop catalogue (now with `size` and `district`) and what's placed (world x/y, `plot_id`, level, `changed_at`); one building per plot per class                                                                                                                     |
| `reef_districts`, `reef_plots`           | The world's nine districts and 70 plots (seeded; mirrored by `src/lib/reefWorld.ts`, a test checks)                                                                                                                                                                     |
| `student_avatars`                        | A student's fish (species, colour, pattern, accessory); own row only, classmates via `class_avatars`                                                                                                                                                                    |
| `reef_last_seen`, `reef_starter_claims`  | When a student last looked at a class's reef; who has had their free starter building                                                                                                                                                                                   |
| `cosmetic_items`                         | The shop catalogue: id, slot, name, fixed price (seeded by migration; mirrored by `src/lib/cosmetics.ts`)                                                                                                                                                               |
| `student_cosmetics` / `student_equipped` | What a student owns, and the item worn per slot (no row = classic look); read-only to the student                                                                                                                                                                       |

Enums: `user_role`, `game_template` (`target-shoot`, `fish-catch`, `boat-race`, `reef-runner`, `quiz`, `bubble-pop`, `pearl-drop`,
`angler-light`), `coin_reason`

Question JSON (`game_content.question_set`, `version: 1`): each question has `id`, `prompt`, and an optional `type`.
No type = multiple choice or true/false (`choices`, `answerIndex`); `blank` = word bank (same fields, prompt has
`___`); `text` (`answers`, 1-5); `number` (`answer`, e.g. "3/4"); `multi` (`choices`, `answerIndexes`); `order`
(`items`, the right order); `match` (`pairs` of `left`/`right`).
(`first_correct`, `star_milestone`, `purchase`). `classes.rewards_enabled` (default on) shows or hides coins and the shop.
`game_instances` also has `lives` (1-5, null = off) and `endless`; only Reef Runner uses them. Goals (game-design §9):
`goal_percent` (null = finish the game, else 1-100), `goal_finish_percent` (1-100, default 50: how far a play that ran out
of lives must get), and `endless_star_rounds` (1-5, default 2: the endless 3-star target, game-design §5.2). A question set is the
`QuestionSet` type in `src/lib/types.ts`: title, grade, and 1+ questions with 2-4 choices and an `answerIndex`.
True/false is a two-choice question whose choices are exactly `True`, `False`.

## Admins

`admins` lists the allowed emails; `is_admin()` is true for a signed-in account with one of them, confirmed and from
Google. The admin page calls `admin_*()` functions, which check it first and record changes in `admin_log`. No RLS
policy has an admin branch.

**View as**: the app keeps the chosen person per tab (`src/lib/viewAs.ts`) and sends `x-koral-view-as: <id>` with every
database request. `api_pre_request()` (PostgREST's `db_pre_request`, set on the `authenticator` role) refuses anyone
but an admin, then swaps the request's claims, so RLS and every function see that person. A student's request is made
read-only, so any function a student's page calls **on load** must not write, or must check
`current_setting('transaction_read_only')` like `todays_review()` does (`behaviors.sql` calls them all that way).
Games still play there: `useGameLauncher` asks `admin_game_questions()` for the answers as the admin (`rpcAs(null, ...)`
leaves the header off) and runs a `previewRound`, which saves nothing. Students' requests still never get answers.

**Student side** (Admin -> My own account) changes the admin's own role, so a teacher's own policies still apply there:
they see the classes they teach and everyone's plays in them. `useStudentGames` narrows plays to their own, and
`teaches(classId)` makes `useGameLauncher` preview those games, since they aren't in the class.

## Database functions (RPCs)

Students never read answer keys. All of these are `security definer`; each checks the caller.

| Function                                                                                               | Who                    | What                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `set_my_role(role, invite_code?)`                                                                      | any                    | Sets the role once; `teacher` needs an open invite code, used up atomically (a wrong one returns null and counts toward 10 per 15 minutes)                   |
| `mark_tour_seen(tour)`, `my_class_teachers()`                                                          | any / student          | Remembers a walkthrough on the account; the teacher's name for each of the caller's classes                                                                  |
| `admin_*()`, `is_admin()`, `who_am_i()`                                                                | admin / any            | See Admins above                                                                                                                                             |
| `create_teacher_invite()`                                                                              | teacher                | A one-time 8-character invite code that lasts 14 days; at most 10 open per teacher                                                                           |
| `join_class(code)`                                                                                     | student                | Adds the caller to a class                                                                                                                                   |
| `save_question_set(id, title, set)`                                                                    | teacher                | Edits in place until first played, then saves a new version                                                                                                  |
| `get_game_for_play(game)`                                                                              | student                | Game settings + questions rebuilt from id, type, prompt, choices                                                                                             |
| `start_play(game, only_ids?)`                                                                          | student                | Starts a play; `only_ids` makes it a practice play; refuses one before `opens_at`, after `closes_at` or past `max_attempts` finished plays (practice exempt) |
| `submit_answer(session, question, choice?, elapsed_ms?, round_number?, answer_text?, chosen_indexes?)` | student                | Grades one answer per round by question type, computes points, enforces Reef Runner lives. Wrong-kind answers are refused; repeats return the first result   |
| `finish_play(session)`                                                                                 | student                | Totals score and points; non-practice plays also get `stars` and pay coins into `coin_ledger` (once each)                                                    |
| `play_rewards(session)`                                                                                | student                | A finished play's stars, coins earned, and the best stars before it (own plays only)                                                                         |
| `my_coin_balance()`                                                                                    | student                | The caller's total coins                                                                                                                                     |
| `buy_cosmetic(item)`                                                                                   | student                | Buys an item if the balance covers it (locked per student); returns the coins left                                                                           |
| `equip_cosmetic(slot, item)`                                                                           | student                | Wears an owned item in its slot; null for the classic look                                                                                                   |
| `game_goal_status(game)`                                                                               | both                   | Per student, whether any finished non-practice play meets the goal (`play_meets_goal`); a game for some students lists only them                             |
| `class_goal_progress(class)`                                                                           | both                   | Per game and student, when their first play that met the goal finished; drives Completed / Late / Goal not met yet                                           |
| `class_leaderboard(game)`                                                                              | both                   | Top 10, "First L." names; only when the class turned it on; by points for speed-bonus and Reef Runner games                                                  |
| `buy_reef_item(class, item, x?, y?, plot?)`, `move_reef_item(item, x?, y?, plot?)`                     | student                | Buildings go on a free plot of their size, decor on a spot in a district; 8 per student, 40-200 per class; refused while `reef_paused`                       |
| `todays_review()`, `finish_review(session)`                                                            | student                | Up to 5 due review questions (adds new misses first); counts a finished practice round as a review and pays its coins                                        |
| `cheer_reef_item(item)`                                                                                | student                | Cheer a classmate's reef item, once a day; returns its cheers                                                                                                |
| `set_student_supports(class, student, extra, aloud, fewer)`                                            | teacher                | Extra time (1, 1.5, 2), read-aloud, fewer choices for one student; `get_game_for_play` and `submit_answer` apply them                                        |
| `refresh_join_code(class)`                                                                             | teacher                | A new join code (the old one stops working); `join_class` refuses new students while `classes.join_locked`                                                   |
| `start_question(session, question, round?)`                                                            | student                | Records when a question appeared (first report counts); `submit_answer` checks answer times against it                                                       |
| `claim_reef_starter(class, item, plot)`                                                                | student                | One free small building per student per class (no ledger row, ignores unlocks)                                                                               |
| `class_avatars(class)`, `class_reef_items(class)`                                                      | both                   | The class's fish (for the world); what's on the reef with who added it, plot and `changed_at`                                                                |
| `claim_worksheet_draft()`, `release_worksheet_draft(teacher)`                                          | teacher / service role | Counts a worksheet draft against the daily 20; gives it back when the call yields nothing (service role only)                                                |
| `rename_student(student, name)`, `flag_student_name(student, flagged)`                                 | teacher                | Rename a student (locks the name) or hide it from classmates                                                                                                 |
| `delete_student_data(class, student)`, `delete_my_account()`                                           | teacher                | Delete a student's data in a class (the account if no class is left); delete the caller's account                                                            |
| `purge_old_data()`                                                                                     | cron                   | Retention: error reports 90 days, question timings and draft records 30 days                                                                                 |

Helper predicates for RLS: `is_teacher()`, `teaches_class()`, `in_class()`, `is_my_student()` (signed-in only).
`classmate_name(full_name, flagged)` gives the "First L." name classmates see.

## Migrations (apply in order)

| File                                                | Adds                                                                                                                       |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `20261013000000_init_schema`                        | Tables, RLS, profile trigger, role and join RPCs                                                                           |
| `20261021000000_secure_grading`                     | Server-side grading RPCs, `play_answers`, `reveal_answers`                                                                 |
| `20261022000000_question_set_versions`              | `save_question_set`, `archived_at`                                                                                         |
| `20261023000000_game_due_dates`                     | `due_at`                                                                                                                   |
| `20261024000000_fish_catch_template`                | `fish-catch` enum value                                                                                                    |
| `20261025000000_game_settings_practice_leaderboard` | Shuffle flags, practice plays, class leaderboard                                                                           |
| `20261026000000_speed_bonus_and_timer`              | `speed_bonus`, `time_limit_seconds`, points, timeouts                                                                      |
| `20261027000000_question_bank`                      | `question_bank` table + RLS                                                                                                |
| `20261027000001_seed_question_bank`                 | 588 questions (generated)                                                                                                  |
| `20261028000000_boat_race_template`                 | `boat-race` enum value                                                                                                     |
| `20261029000000_reef_runner_template`               | `reef-runner` enum value                                                                                                   |
| `20261029000001_reef_runner_lives_endless_streak`   | `lives`, `endless`, `play_answers.round`, streak bonus                                                                     |
| `20261105000000_game_goals`                         | Goal columns, `endless_star_rounds`, `game_goal_status()`                                                                  |
| `20261105000001_coins_ledger`                       | `play_sessions.stars`, `coin_ledger`, rewards RPCs                                                                         |
| `20261105000002_coin_reason_purchase`               | `purchase` enum value                                                                                                      |
| `20261105000003_cosmetics_shop`                     | Shop catalogue, owned and equipped items, buy/equip RPCs, `rewards_enabled`                                                |
| `20261110000000_quiz_template`                      | `quiz` enum value                                                                                                          |
| `20261110000001_question_types`                     | Typed and pick-all answers, grading by type, allow-list for students                                                       |
| `20261110000002_client_errors`                      | `client_errors` table for error reports                                                                                    |
| `20261110000003_question_explanations`              | `submit_answer` returns a question's explanation after a wrong answer                                                      |
| `20261111000000_class_reef`                         | `reef_enabled`, `reef_unlocked`, reef functions, `finish_play` raises the reef                                             |
| `20261111000001_order_match`                        | Put-in-order and matching: `answer_list`, server shuffles, grading                                                         |
| `20261111000002_study_cards`                        | `study_cards(game)`: flashcards of answered questions when answers are shown                                               |
| `20261111000003_question_bank_numbers`              | Bank rows can be typed numbers (`answer`, `question_bank_shape`)                                                           |
| `20261111000004_question_bank_update`               | Generated bank upsert (651 questions, 63 typed numbers)                                                                    |
| `20261111000005_question_images`                    | `question-images` bucket + Storage policies; `image`/`imageAlt` allow-listed                                               |
| `20261111000006_bubble_pop_template`                | `bubble-pop` added to the `game_template` enum                                                                             |
| `20261111000007_reef_coin_reasons`                  | coin reasons `reef_purchase`, `reef_refund`                                                                                |
| `20261111000008_reef_shop`                          | reef shop: catalogue, placed items, buy/upgrade/move/remove RPCs                                                           |
| `20261111000009_reef_world`                         | Districts, plots, 23 buildings, plot-aware buy/move, caps, pause, avatars                                                  |
| `20261111000010_reef_starter`                       | `claim_reef_starter`, `reef_starter_claims`                                                                                |
| `20261111000011_reef_name_tags`                     | `classes.reef_name_tags` (teacher can hide names over fish)                                                                |
| `20261112000000_class_safety`                       | Join code refresh/lock, server-side question timing, active-student reef average                                           |
| `20261112000001_teaching_loop`                      | Games for some students, per-student supports, skills stay teacher-side                                                    |
| `20261112000002_review_coin_reason`                 | coin reason `review`                                                                                                       |
| `20261112000003_learning_rewards`                   | Daily review (schedule + coins), class reef goal, cheers                                                                   |
| `20261123000000_worksheet_drafts`                   | `worksheet_drafts`, `claim_worksheet_draft()` (worksheet import: teachers only, 20 a day)                                  |
| `20261201000000_helper_grants`                      | RLS helpers callable only when signed in; index on `coin_ledger (reef_item_id)` (advisor fixes)                            |
| `20261202000000_abuse_limits`                       | `join_attempts` (10 wrong codes per 15 min), `client_errors` cap (30 an hour), `release_worksheet_draft()`                 |
| `20261202000001_student_privacy`                    | `classmate_name()`, rename/flag names, `delete_student_data()`, `delete_my_account()`, `purge_old_data()` (pg_cron)        |
| `20261202000002_pearl_drop_template`                | `pearl-drop` added to the `game_template` enum                                                                             |
| `20261202000003_angler_light_template`              | `angler-light` added to the `game_template` enum                                                                           |
| `20261203000000_goal_progress`                      | `play_meets_goal()` (the goal rule in one place), `class_goal_progress()`, `game_goal_status()` on the shared rule         |
| `20261203000001_attempt_details`                    | `play_answers.elapsed_ms`, `speed_points`, `streak_points`; `submit_answer` records them                                   |
| `20261206000000_game_is_mine_private`               | `game_is_mine()` no longer callable through the API (only definer functions use it)                                        |
| `20261206000001_teacher_bank`                       | Set subject/tags (`label_question_set`), `teacher_questions` (own bank, shareable with teachers)                           |
| `20261207000002_puffer_launch_template`             | `puffer-launch` game template enum value (`if not exists`: already on the hosted project)                                  |
| `20261210000000_teacher_invites`                    | `teacher_invites`, `invite_attempts`, `create_teacher_invite()`; `set_my_role` needs an invite code for `teacher` (#128)   |
| `20261210000001_ai_drafts`                          | `teacher_questions.source` (`teacher` / `ai`), `ai_calls` (AI provider call log, service role only; purged after 180 days) |
| `20261215000001_game_marks`                         | `game_instances.pinned`/`label`/`done_at`; `student_folders`, `student_game_marks`                                         |
| `20261207000001_finish_within_tries`                | Trigger re-checks `max_attempts` as a play finishes, under a per-student, per-game lock                                    |
| `20261207000000_play_limits`                        | `opens_at`, `closes_at`, `max_attempts` on games; `start_play` refuses plays outside them (practice exempt)                |
| `20261206000006_question_bank_update`               | Bank content: 1,049 questions, grades 6-7 and Virginia SOL topics                                                          |
| `20261206000005_grades_6_7`                         | Classes, the bank and saved questions accept grades 3-7 (was 3-5)                                                          |
| `20261206000004_slowmo`                             | Slow-mo: 3 right in a row in a timed game gives the next question 1.5x the time; `submit_answer` returns `slowmo`          |
| `20261206000003_reef_defense_template`              | `reef-defense` game template enum value                                                                                    |
| `20261206000002_big_questions_shield`               | Every 5th answer counts double; Reef Runner shield (5 in a row absorbs a wrong answer); `submit_answer` returns both       |

Never edit an applied migration; add a new one and regenerate `database.types.ts` (`npm run types:gen`).

## Edge functions

- `draft-questions` (`supabase/functions/draft-questions`): worksheet PDF (and its text) to draft questions for one
  game. Tries providers in order (`providers.ts`: Gemini, Groq, OpenRouter, Cerebras, Claude; each with its own key
  secret), falls through busy or failing ones (`chain.ts`), and logs each call in `ai_calls`. See
  [worksheet-import.md](worksheet-import.md).

## Playing a game (flow)

1. Student opens a game: `get_game_for_play` -> `GamePlayer` (settings, shuffled per round in the browser).
2. `PhaserGame` starts a scene with the questions and `GameOptions` (timer, speed bonus; lives, endless, best points).
   Quiz games, and arcade games whose set has typed or pick-all questions (`templateFits()`), render `QuizStage`
   instead; it calls the same `onAnswer` with `text` or `choiceIndexes` for those types.
3. The scene (a `QuestionScene` subclass) emits `answer` {questionId, choiceIndex, elapsedMs, round?}; `-1` means the timer ran out.
   With lives the game ends when they run out; endless games start a new shuffled `round` instead of finishing.
4. `GamePlayer` maps the shuffled choice back to the original index (`shuffle.ts`), then `PlayRound.grade`:
   students -> `submit_answer`; teacher preview -> local grading with the same points formula.
5. React replies `answer-result` (or `answer-failed` to retry); the scene shows feedback and moves on.
6. On finish: `finish_play` (sets stars, pays coins), then `play_rewards` for the end screen (`endScreenModel()` in
   `src/lib/endScreen.ts`). Previews compute stars locally. "Practice N missed" starts a new play with `only_ids`.

Points: correct = 1000, or 500-1000 by speed when the speed bonus is on (window = time limit, else 20 s).
Reef Runner adds a streak bonus: +500 per right answer already in the streak, up to +2000.
The formula exists in `src/lib/scoring.ts` and in `submit_answer`; change both together.

## Question bank

Source: `content/question-bank/grade{3,4,5}.mjs` (hand-written `question | right | wrong | wrong | wrong`
lines per topic, plus `generators.mjs` for arithmetic so answers are computed; `kind: 'number'` topics become
typed-number rows with an `answer` and no choices). `index.mjs` turns it into rows
(stable slug, answer position from a hash, True/False kept in order). `bank.test.mjs` checks limits,
duplicates, answer spread, and arithmetic. `scripts/build-question-bank.mjs` writes the upsert migration.
In the app: `QuestionBankPicker` (filters, select, add) -> `addBankQuestions` copies into the draft.

## Testing

- Unit tests live beside the code (`*.test.ts`) and in `content/question-bank/bank.test.mjs`.
- Database behavior tests: `supabase/tests/stub_auth.sql` stubs Supabase's `auth` schema and roles, then
  `scripts/test-db.sh` applies every migration to an empty Postgres and runs `supabase/tests/behaviors.sql`
  (assertions for grading, points, timeouts, practice plays, the leaderboard, and privacy/RLS). Run it locally with
  `DATABASE_URL=... npm run test:db`; CI runs it as the `database` job. `supabase/tests/concurrency.sh` then runs two purchases
  at once in separate sessions and checks the balance can't go negative. A deliberately broken points formula and a
  leaked answer key were both caught when checked.
- Browser smoke test: `npm run e2e` builds the real app against an in-memory Supabase (`e2e/supabase-mock.ts`)
  and plays a game to the end screen with the keyboard in headless Chrome (`e2e/smoke.mjs`); CI job "Browser smoke
  test" (a required check).
- Performance: `npm run perf` plays each game for 60 s in headless Chrome with 4x CPU throttling and prints fps
  and frame times per game (`scripts/perf/`; method and baseline in [perf-baseline.md](perf-baseline.md)).
- `?demo` (dev and e2e builds) fills the mock with a teacher, students and plays, for screenshots and manual checks.
