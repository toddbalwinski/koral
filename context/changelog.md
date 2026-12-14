# Changelog

Newest first. Work from 2026-10-13 to 2026-12-14; branch names link entries to their PRs.

## Marking games, for teachers and students - `game-marks`

- **Teachers pin, label and mark games done** (a game's More menu): a pinned game sits at the top of the list for
  the teacher and the students; a label (Quiz, Test, Review, Homework, Practice; under "Name, folder and label") shows
  on the game for both; a game marked done moves to students' Finished but can still be played (closing or archiving
  it stops play).
- **Students organize their own list**: their own folders (chips next to To do and Finished), pins and archive, from
  a More menu on each game. Only they see them. Migration `20261215000001_game_marks`: `game_instances.pinned`,
  `label`, `done_at`; `student_folders` and `student_game_marks`, which hang off `class_members` so leaving a class or
  deleting the account removes them. `behaviors.sql` and the smoke test cover both.
- The new game form asks for the game's name (and folder) first, above the questions.
- `GameShelfBar` moved to `components/` and takes its chips from the page, so both lists share it.

## Games on an admin's student side - `admin-student-side`

- **An admin who teaches couldn't play their own classes' games from Admin -> Student side** ("We couldn't open ...").
  The server shows them the classes they teach, but only opens games for students who joined. Those games now play
  as a preview: graded in the browser, nothing saved. If they joined the class with its code, plays save as before.
- **Their students' plays counted as theirs** in that view (average, Finished, and a one-try game locked once any
  student had played it). Student pages now load only the signed-in student's own plays.

## Reef world: placing by tapping, and the keys at once - `release-cleanup`

- **Placing or moving decor by tapping the sea in the reef world failed** with "invalid input syntax for type
  integer": the world sent the tap's exact point (e.g. 412.73), and `buy_reef_item` / `move_reef_item` take whole
  numbers. The reef picture and "Pick a spot for me" already rounded. `spot-selected` now sends integers, the e2e mock
  refuses fractions like Postgres, and the smoke test moves a treasure chest in the world.
- **The arrow keys did nothing in the reef world until it was clicked**: the keys only steer while the canvas has
  focus, and focus stayed on the "Explore the reef world" button behind it. The canvas takes focus when the world
  opens (not from a form field, since changing a setting restarts the world) and again when "Make your fish!" closes.
- `behaviors.sql`: a classmate in the same class can't move another student's reef item (the old check used a
  student outside the class, whom `move_reef_item` refuses for not being in it).
- From a Playwright run through every student and teacher screen (demo mode):
  - **Joining a class gave no answer where you looked**: "You joined …!" appeared at the top of the page while the
    form is at the side (the bottom on a phone), and it said "You joined" for a class the student was already in.
    The form now says it next to the button ("You're already in Room 5." when so), and typing clears an old error.
  - **A class goal past its day still said "1 to go"**; it now says "Time's up: the class got to 1.5."
    (`goalProgressText(average, target, by)`).
  - **Tries took any number** (-5, 99, 2.5), which the database (1-20) refuses with a raw error; the new and edit
    game forms now say "Tries must be a whole number from 1 to 20" (`limitsProblem`).
  - The builder's "N of M ready" counted questions marked "Fix this question".
- **Mixed numbers are read as mixed numbers**: "4 1/2" was graded as 41/2 (every space was dropped), so a student
  typing the right mixed number was marked wrong and a teacher's "4 1/2" answer key was stored wrong. `parseNumber()`
  and `answer_number()` (migration `20261215000000_mixed_numbers`) now read a whole number, a space and a fraction as
  one number; "3 / 4" and "1 000" still work. Number boxes use the full keyboard (`inputMode="text"`): a phone's
  decimal keypad has no "/" or space.
- **Leaving a game early asks first, and counts**: after at least one answer, Exit asks "Leave the game?" (Keep
  playing / Leave and count it). Leaving finishes the play (`finish_play`), so it counts as a play and a try, scored
  out of every question. Practice asks too, without counting; previews and unanswered games just close.
  `GameNotice` is the dialog, over the paused game.
- **When the teacher deletes the game or removes the student mid-play**, the server refuses the next answer ("Play
  session not found."), and the game used to ask "tap again" forever. It now stops and says which ("This game isn't
  here anymore…" / "You're not in this class anymore…") with Back to my classes: a deleted game takes its plays with
  it, a removed student keeps theirs (`PlayRound.whyGone`, `isPlayGone`). The e2e mock refuses answers the same way
  and exposes `window.__mockDb` so the smoke test can change things mid-play.
- **Past due dates and closing days are refused**: the date pickers start at today, the due date warns as soon as a
  past day is picked, and Create/Save won't go ahead (`pastDayProblem`; a day an existing game already has is kept).
  Small errors in a form field (`.field small.form-error`) now show in the error colour, not grey.
- **A public privacy page** (`/privacy`, signed in or out; `PrivacyPage`): what Koral keeps, who sees it, AI and
  worksheets, how long, and deleting, in plain words from [privacy.md](privacy.md). Linked from the front page's
  footer and the sign-in card.

## Steady reef camera, and playing while viewing as a student - `view-as-play-and-camera`

- **The view pulsed while swimming in the reef world**: the camera zoomed out with the fish's speed (9% swimming, 17%
  on a dash) and back in at every stop, and slid back from looking ahead. The zoom is fixed now and the camera stays
  on the fish. A held mouse or a tap slows the fish as it arrives, so it no longer swims past the spot and turns back.
- **An admin viewing as a student can play their games.** They were blocked on purpose, because that view is
  read-only; real students were never affected. The round is graded in the browser like a teacher's preview and
  nothing is saved. Migration `20261214000000_admin_play` (`admin_game_questions()`, admins only).
- **Why a game won't open** (closed, no tries left, not open yet, or it failed to load) is a quiet popup in the bottom
  right instead of red text on the page. It closes itself after 10 seconds, or with OK.
- Viewing as a student who has no fish yet no longer gets stuck on "Make your fish!", which couldn't be saved: the
  admin swims as a fish kept in the tab.
- **A link or refresh opened a game with no tries left** (the server then refused the play): the check ran before the
  student's plays had loaded. It waits for them now (`useAsync`'s `fresh`).
- The "Viewing as" bar no longer covers a game's or the reef world's own buttons at the top.

## Final fixes - `final-fixes`

The team's last list of fixes and features, in one PR. Migrations `20261213000000_folders_archive_tours` and
`20261213000001_admin`.

- **The walkthrough replayed on every sign-in** (it was remembered per browser only) and, for students, opened after
  the first game. The account remembers it now (`profiles.tours_seen`, `mark_tour_seen()`), and it opens only on
  landing on home, never after a game.
- **Settings pages** for teachers and students (`/settings`): name, reading options, sound, the tour, invites, sign
  out. **Delete account** is at the bottom and needs the phrase typed. The old Account and Reading menus are gone. A
  class's switches moved to its own **Settings** tab, which can also rename it and change its grade.
- **Folders, names, archive and sorting** for a class's games (`game_folders`, `game_instances.folder_id` and
  `archived_at`). Students see folder names as headings, and their own games split into **To do** and **Finished**.
  An archived game disappears for students and takes no new plays (a trigger); its results stay.
- **Student home has a card per class** (colour, teacher, what's waiting, average), and each class has its own page.
- **My progress per class**: average, games played, stars and due dates for each, and `/progress/<class>`.
- **Teacher home** (`/`): a card per class with a picture of its reef that opens the reef world. The reef has its own
  tab on the class page (it was at the bottom of Insights).
- **The reef picture is made of the reef world's own art** (`scripts/reef-picture.mjs`) instead of separate flat
  drawings, shows buildings on Home's plots, and covers more of Home Reef (1500 x 750 world units, was 800 x 400), so
  things no longer pile up. The reef shop shows the same pictures.
- **The minimap opens up** when pointed at (or tapped), with every district named.
- **Start screen** before every game with how to play it, and a **?** in the game bar that explains it and pauses it.
- **The shop shows each look** on the turtle, boat or crosshair it changes, and says what looks are for.
- **New game**: the ten games sit five to a row.
- **Admin page** (`/admin`) for the accounts in the `admins` table: totals, every class and person, rename, move,
  delete, change role, and **View as** any teacher or student. See architecture.md (Admins) and privacy.md.

## Bug sweep - `bug-sweep`

A full pass for problems users would hit (no new features): every screen clicked through as teacher and student
at phone and laptop sizes, every game played to the end (keys, timeouts, phone taps), URL edge cases, and a read of
the risky code. The log is in `qa-evidence.md` (Bug sweep, 2026-12-11).

- **Read aloud never worked in the arcade games**, only in the Quiz: `GameStage` didn't pass `onQuestionShown` to
  `PhaserGame` (missing since read-aloud was added). A support teachers turn on per student.
- **A closed, not-yet-open or used-up game opened from a link** (a bookmark, the back button, an old tab) started
  anyway, and the server refused every answer ("Oops, tap again" forever). `useGameLauncher` now checks `playLock()`
  first and says why. The mock's `start_play` refuses a closed game like the server.
- **A cut-off link crashed the student app** ("Something went wrong"): `match()` threw on a bad `%` escape.
- **The game overlay didn't hold keyboard focus**: Tab went to the hidden home page behind it. It now renders
  outside `#root`, which is inert while it's open, takes focus, and gives it back to the opener on close.
- **Phone held sideways**: the game was sized from the screen height minus 150 px (320 px wide on an 844 x 390
  phone). On short landscape screens the bar and footer are slimmer and the game fills the space left (376 px).
- **Class code box**: a space or dash ("ABC 234" copied from the board) used one of the 6 characters, so the code
  couldn't be finished. Anything but letters and digits is dropped as typed (pasting works too).
- **New game, Cancel** threw away typed questions without asking (Edit questions asks); neither form warned before
  a refresh or closing the tab. Both now ask (`useLeaveWarning`).
- **Gradebook CSV**: a student-chosen name such as `=HYPERLINK(...)` ran as a formula in Excel or Sheets; text
  starting with `= + - @` is now written as text. The download URL is revoked after a second, not at once
  (Safari can fail the download otherwise).
- **Preset questions failed the game checks.** Added from the bank, a question brings its SOL topic as its skill, and
  226 of the 1,049 had topics over the 40-character skill limit ("Literary text: theme, point of view, figurative
  language (SOL 6.RL)"), so 11 of the 20 SOL practice tests couldn't be saved as a game. The limit is now 80 (the
  bank's own limit; `LIMITS.topic`, mirrored in the drafting function's `DRAFT_LIMITS`).
- **Capitalization questions couldn't be saved**: the choice check ignored case, so "Richmond" and "richmond" were
  "the same" (one bank question, and any a teacher wrote). Choices now compare exactly (they're graded by position);
  typed answers still ignore case. Worksheet drafts keep such choices too.
- `bank.test.mjs` now runs every bank question, every SOL practice test and both sample sets through the New game
  checks, so preset content can't fail them again.
- Smoke test: a link to a closed game, Tab inside the game, and read-aloud in an arcade game.

## Actions budget audit and hardening - `ci-budget`

- Audit of every Actions run since 2026-11-20 (1,896 billable minutes; 1,326 of them 2026-12-06 to 12-11), after
  the instructor's 2026-12-11 note on class-wide usage. Findings and rules in `known-issues.md`.
- CI is one job, `CI checks`, instead of three (about 4 billed minutes a run instead of 5.4); the ruleset requires
  it instead of the three old names. Draft PRs skip CI, and docs-only PRs pass after a check step.
- `timeout-minutes` on CI and on the database deploy (GitHub's default is 6 hours).
- Actions pinned to commit SHAs; Dependabot runs monthly with one grouped PR per ecosystem (was weekly, up to 5).
- The database deploy only runs from `main`, even when started by hand from another branch.
- `npm run verify` runs the local checks in one command; `CLAUDE.md` asks for it before every push.
- QuestionBuilder test: stub `supabase.rpc` for the worksheet allowance call. The unhandled error made `npm test`
  exit 1 on `main` even though every test passed.

## Context cleanup - `context-cleanup`

- Removed `Claude outputs/`, generated QA report files that weren't source (now in `.gitignore`), and
  `context/admin-dashboard-plan.md`, a plan that was never built.
- `platform-plan.md` and `upgrade-plan.md` are finished, so they moved to `context/archive/`. The changelog and the
  report cite them, so their links point to the new place.
- `.claude/` and `.github/skills/` were already in `.gitignore` as local tool installs but had been committed
  anyway. They're now untracked, and local copies stay.
- CI runs on pull requests to `main` and on `main`, not on every branch push, which halves its Actions minutes.
- `known-issues.md` records the PRs merged without CI on 2026-12-11, while Actions was out of minutes, and the local
  checks they passed instead.

## Worksheet draft limits, progress and finish notifications - `worksheet-draft-jobs`

- **Limits per teacher and for the site:** one draft at a time, 8 an hour, 20 a day (as before), and at most 10 a
  minute across the site so one busy class can't spend the shared free-tier quota. The numbers live in
  `worksheet_draft_limits()`; `claim_worksheet_draft()` enforces them (SQLSTATE `KR429`, answered 429 with when to
  try again) and `worksheet_draft_allowance()` shows them on the upload panel ("18 of 20 drafts left today", or
  "You can draft 8 worksheets an hour. Try again in about 21 minutes." with the button off). The function marks a
  draft finished (`finish_worksheet_draft()`, service role) so the next can start.
- **Progress bar:** reading the worksheet, writing questions, checking the answers. The model's reply comes at once,
  so the writing stage eases toward 90% instead of guessing (`draftProgress()`).
- **Keep working while it drafts:** the draft runs outside the panel (`src/lib/worksheetJob.ts`), so the teacher can
  close the panel or the builder. A toast on every teacher page shows progress, then "N questions ready" with
  Review, which opens the builder's worksheet panel on the result. In another tab: a mark in the tab title and, if
  turned on, a browser notification that opens the result. Leaving the page mid-draft asks first.
- Migration `20261211000000_draft_limits` (applied on merge). Deploy `draft-questions` after it: an older function
  never marks drafts finished, so each draft would block the next for 2 minutes. Tests: every limit, the allowance,
  finishing and giving back (behaviors.sql), the job store and progress (vitest), and the smoke test closes the panel
  mid-draft and reviews from the toast.

## Structure: results of the refactor series - `refactor-report`

- `code-structure.md` now lists every PR in the series (#142-#151) with what each split, and the before/after
  numbers measured on all of them merged together. Functions over 300 lines went 7 -> 0 and files over 300 lines
  32 -> 22; functions over 50 lines went up, 124 -> 148, with the reason given. Leftovers are issues #152-#155.
  `report-evidence.md` §6 has the summary. Docs only.

## Structure: the draft-questions edge function - `refactor-draft-function`

- Structure only, no behaviour change. The 125-line `Deno.serve` handler in `draft-questions/index.ts` is now 60:
  request validation is `readRequest()` in `request.ts` (pure; new Deno test for its defaults, limits and errors),
  the provider choice `chooseProviders()` and the reply `draftReply()` are named steps in `index.ts`, and today's
  call counts and the call log are `callsToday()` and `callLogger()` in `usage.ts`. The provider call itself was
  already apart (`chain.ts`, `providers.ts`). Same order: auth, body, validation, providers before the claim (so a
  missing key doesn't use up a teacher's allowance), claim, give-back on failure. `deno check` and the 17 Deno
  tests pass. Needs a redeploy (`supabase functions deploy draft-questions`) after merge to take effect, though
  nothing it does changes.

## Structure: the game overlay and the class reef panel - `refactor-player-reef`

- Structure only, no behaviour change. `GamePlayer.tsx` (380 lines; 292-line component) keeps the round's setup
  and layout (161): the top bar is `GamePlayerBar`, the Quiz-or-Phaser choice is `GameStage` (Phaser still loads
  lazily from it), the answer tally (misses, reasons, streak, points, offline) is `useAnswerTally`, saving and the
  end screen's delay are `useRoundFinish`, and read-aloud is `useReadAloud`. `withTimeout` moved to `lib/retry.ts`;
  `missedPrompts` and `missedExplanations` joined `lib/endScreen.ts`. `ClassReef.tsx` (348; 325) keeps the scene
  and world (160); the selected card, progress text, goal form and buttons are in `components/classReef/`, the
  switches and goal in `useReefSettings`, full screen in `useFullscreen`, and the goal maths (`starPercent`,
  `goalProgressText`) in `lib/reef.ts`. `GamePlayer.test.tsx` (2) and `ClassReef.test.tsx` (4) were run against the
  old components too and pass on both.

## Structure: the teacher class page - `refactor-class-views`

- Structure only, no behaviour change. `ClassDetail.tsx` (377 lines; 340-line component), `GamesPanel.tsx` (316; 276) and `StudentProfile.tsx` (348; 293) are split into section components: the code tile, stat tiles,
  switches, tab bar and tab content; a game row, the open editor and the preview; the profile's tiles, games table
  and sections. State moved to `useJoinCode`, `useOptimisticToggle` (the four class switches shared one
  flip-save-flip-back block, written four times) and `useStudentProfile`; `MenuButton` replaces four copies of
  close-the-menu-then-act; `playPercent` joins `averagePercent` in `lib/results.ts`. Every `data-tour` target stays
  on the same element. `ClassViews.test.tsx` (4 tests) was written first and passes before and after. Longest
  function 340 -> 115 lines.

## Structure: the Quiz game - `refactor-quiz-stage`

- Structure only, no behaviour change. `QuizStage.tsx` (443 lines; one 380-line component) keeps the card's layout
  and the per-question effects (122-line component). The header, prompt, one input per answer kind and the
  feedback are components in `components/quiz/`; the round's state is `useQuizRound`, with `useQuizTimer` and
  `useChoiceKeys`; the answer rules (what Check sends or asks for, blank fill, choice marks, feedback) are pure in
  `lib/quizAnswer.ts`. `QuizStage.test.tsx` (7 tests: every answer kind, keys 1-4, timeout, a failed save) was
  written first and passes before and after; `quizAnswer.test.ts` covers the rules. Grading is untouched.

## Structure: the student reef page - `refactor-reef-page`

- Structure only, no behaviour change. `ReefPage.tsx` (568 lines; one 508-line component) keeps loading and the
  choice of view (171 lines). The picture view, reef world, controls, placing steps, selected item, starter offer,
  fish editor and the "new since your last visit" list (written twice before, once now) are components in
  `components/reef/`; buying, placing and moving are `useReefActions`, the fish `useMyFish`, and the placing rules
  pure in `lib/reefPlacing.ts` (`reefPlacing.test.ts`). The smoke test's reef steps (buy and place, cheer, explore,
  starter, pause) pass unchanged.

## Structure: the question builder - `refactor-question-builder`

- Structure only, no behaviour change. `QuestionBuilder.tsx` (759 lines; one 657-line component) keeps the layout
  (154-line component). The bar, sidebar, set fields, question card and adding panels are components; the list
  edits and typing flow are `useBuilderQuestions`, with `useBankSaver` and `useFocusLater`; the type list and list
  edits are pure (`lib/questionKinds.ts`, `lib/questionList.ts`). `QuestionBuilder.test.tsx` (6 tests: Enter flow,
  add/move/remove, type change, error alert, one panel at a time) was written first and passes before and after;
  `questionList.test.ts` covers the pure edits.

## Structure: the student home - `refactor-student-home`

- Structure only, no behaviour change. `StudentHome.tsx` (714 lines; one 570-line component) keeps the page's
  layout (155 lines). Its sections are components in `components/student/`, its data and actions are hooks
  (`useStudentGames`, `useGameLauncher`, `usePickedClass`, `useShopActions`), and the play helpers are pure
  functions in `lib/studentPlays.ts`. All four `data-tour` targets (greeting, review, games, coins) are on the same
  elements. New tests: `studentPlays.test.ts`, `PlayCard.test.tsx`.

## Structure: the Students tab - `refactor-students-panel`

- Structure only, no behaviour change. `StudentsPanel.tsx` (541 lines) is split into `RosterTable`, `RosterRow`,
  `AssignmentsTable`, `NameEditor` and `SupportsEditor`, a `useRosterActions` hook (remove, delete data, flag name,
  with their confirms and notices) and the pure `lib/gradebook.ts` (CSV rows). New tests: `gradebook.test.ts` and
  `StudentsPanel.test.tsx`, which also pass against the old component.

## Structure: question-set validation - `refactor-question-set`

- First structure-only refactor ([code-structure.md](code-structure.md) has the plan and numbers). `questionSet.ts`
  is split into `questionLimits.ts`, `questionChecks.ts` (one small checker per concern) and the parsing it keeps;
  it re-exports the rest, so no importer changed. No behaviour change: every existing test passes unchanged, and
  `questionChecks.test.ts` covers the shared row check.

## AI worksheet drafts for each game, several providers - `ai-worksheet-drafts`

- **Questions written for the game:** the worksheet import asks which game the questions are for (default: the game
  being set up) and drafts only what that game plays, with answers short enough for its targets (Puffer Launch 12
  letters, Bubble Pop 14, the Quiz 60; Reef Runner never gets typed answers; only the Quiz gets pick-all, order and
  matching). Profiles, the prompt and the JSON schema live in `supabase/functions/_shared/drafting.ts`, shared by the
  edge function and the app; a test keeps them in step with `GAME_TEMPLATES` and `LIMITS`.
- **One item shape for every kind** (`DraftItem`), mapped straight onto the QuestionSet contract with its topic,
  explanation and difficulty, and checked by the builder's own rules. Drafts arrive marked `aiDrafted`; saving one to
  the teacher's bank records `teacher_questions.source = 'ai'`. The set's title and subject are suggested.
- **Several providers, free first:** `draft-questions` tries Gemini, Groq, OpenRouter, Cerebras, then Claude (each
  only with its key secret), falls through busy, down or confused ones, and keeps each under a daily cap
  (`DRAFT_DAILY_CAPS`). The browser reads the PDF's text (`unpdf` 2.2.2, a lazy chunk) for providers that only take
  text; scans go to the ones that read PDFs. Every call is logged in `ai_calls` (service role only, no personal data,
  purged after 180 days).
- Tested with real Gemini and Groq keys on a grade 5 worksheet: Groq answers in 3-4 s, Gemini in 20-40 s (and is often
  overloaded), so Groq goes first when the worksheet has text, and an overloaded Gemini retries on
  `gemini-3.5-flash-lite`. Output tokens scale with the question count (Groq's free tier refused 16,000); a 110 s
  timeout and a seconds count replace an endless spinner; a wrong choice that is really right (same arithmetic value)
  is left out with a note; older function replies (no `kind`) still work.
- Arcade drafts are always questions with answers to pick from (no typed answers, which covered the game with a
  Quiz-like panel); Puffer Launch always gets exactly 4 choices (a castle each), never true/false. A typed number that
  arrives anyway becomes 4 choices with nearby wrong numbers, flagged. The builder's adding panels (bank,
  spreadsheet, worksheet) open one at a time. Puffer Launch's card now says it plays typed answers too, like the other
  arcade games.
- **Answers are never cut off in games.** Puffer Launch's tower and step signs allowed one line (`maxLines`), so long
  answers lost their end and two answers starting "(7 × 10) +" looked the same. Every arcade game's answer labels
  now go through `fitLabel()` (`src/games/shared/fitLabel.ts`, tested): one line or wrapped onto up to 3, scaled
  only as much as needed to fit the target, and Puffer Launch picks its layout by how the labels will really fit.
  Fish Catch and Angler Light labels stay clear of the fish's eye. The perf harness's `long=1` loads long answers
  that start the same, for checking. Short answers look as before.
- **UI pass:** a draft that yields no usable questions says so (and what to check) instead of showing a disabled
  "Add 0 questions"; the "Made for" line reads as a sentence ("Questions will be multiple choice or word-bank blanks
  (4 choices each) with answers of up to 12 letters, so they play in Puffer Launch."). On a phone the builder's
  add buttons wrap instead of scrolling sideways (the worksheet button was off-screen), and focusing a field no
  longer slides the whole builder, Back and Done included, off the top (`overflow: clip` on the dialog).
- Tested with real keys on three grade 5 worksheets (distributive property, mixed numbers, money) across every game:
  Gemini now defaults to `gemini-3.5-flash-lite` (3-8 s and faithful to the PDF; `gemini-flash-latest`, 20-66 s,
  is its overload fallback); a worksheet whose text lost its layout (stacked fractions) goes to Gemini first
  (`layoutLost()`), since text-only models then write their own problems; "simplest form" questions keep their
  equal-value wrong answers; a `__` gap counts. The perf harness can play an injected question set
  (`window.__questionSet`).
- Migration `20261210000001_ai_drafts` (the Deploy database workflow applies it on merge; the `draft-questions`
  function is deployed by hand). Tests: drafting rules and the
  reply-to-question conversion (vitest), the provider chain and adapters (Deno, stand-in network), `source` and the
  `ai_calls` lockdown (behaviors.sql). The upload screen asks for blank worksheets (free tiers may keep what they're
  sent).

## Automatic database deploys - `db-deploy-on`

- The `SUPABASE_DB_URL` repository secret is set (2026-12-10), so the Deploy database workflow now runs
  `supabase db push` whenever migrations reach `main`. Its first run, started by hand, connected through the Session
  pooler and found the hosted history already matching the repo ("Remote database is up to date").
- `deploy.md`, `known-issues.md`, `report-evidence.md` and `CLAUDE.md` updated.

## Teacher invites - `teacher-invites`

- Fixes #128 (defect D1): a new account can no longer make itself a teacher. Choosing "I'm a teacher" asks for an
  invite code from a teacher who already uses Koral; a wrong, used or expired code gets "That code didn't work. Ask
  the teacher who invited you for a new one." Students choose as before, with no code.
- Account -> **Invite a teacher** makes a one-time code (8 characters, no look-alikes, lasts 14 days, at most 10 open)
  with a Copy button, and lists the open ones with their expiry (`InviteTeacherDialog`).
- Migration `20261210000000_teacher_invites.sql`: `teacher_invites` (a teacher reads only their own),
  `invite_attempts`, `create_teacher_invite()`, and `set_my_role(new_role, invite_code)`, which locks and uses up the
  invite in one step and limits wrong codes to 10 per 15 minutes like `join_class`. The role is still set once; the
  three hosted teachers keep theirs. The first teacher on a fresh project: [deploy.md](deploy.md).
- Tests: DB behaviors (no code, wrong code, works once, expired, students can't invite, own invites only, the cap,
  the wrong-code limit, existing teachers keep the role), a concurrent-use check in `concurrency.sh` (two sign-ups
  with one code: one teacher), component tests for the role page and the dialog, and a smoke step (wrong code, then
  `TEACHER123`, then the new teacher makes an invite). Three deliberate breaks were caught: a reusable code, no row
  lock (two teachers from one code), no wrong-code limit.
- Demo mode and the e2e mock accept `TEACHER123` (never the real database).

## Required review - `evidence-dec10`

- The "Protect Main" ruleset requires one approving review from someone other than the author, and a new push
  dismisses stale approvals. It was turned on 2026-12-10 at 14:05 EST and turned off at 14:20 EST to merge without
  review; it was still off when #137 and #138 merged. Every PR merged so far (#1-#138) had no review.
- [report-evidence.md](report-evidence.md) records the change, the merges of #126, #133, #134 and #135 (D9), and
  the design plan for the teacher-role risk on #128.

## Bank picker closes after Add - `bank-picker-close`

- The question-bank picker now closes once questions are added, from Koral's bank or from saved / shared questions
  (defect D9 in [qa-evidence.md](qa-evidence.md); before, it stayed open and needed an extra click).
  `QuestionBankPicker.test.tsx` fails without the fix.

## Report evidence - `report-evidence`

- [report-evidence.md](report-evidence.md): the evidence for the technical report's Software Engineering Practice
  section (review, issues, deployment, CI/CD, quality wins, maintainability, contributions, scope), collected
  2026-12-10 from GitHub and the hosted project, with a full test run. It says plainly what didn't happen (no PR
  reviews, no GitHub Issues before 2026-12-10, no hosting yet).
- `.prettierignore` skips `.impeccable/audit/` (git-ignored local reports that failed `format:check` locally).

## Leaner Gemini drafts - `gemini-lean`

- `draft-questions` asks Gemini for low thinking (`thinkingConfig.thinkingLevel: LOW`): cheaper and faster for
  what is mostly extraction. The question schema's fields carry short descriptions (both providers read them),
  which steer the JSON toward the limits the browser enforces.

## Art polish - `art-polish`

- Kenney sprites no longer show a faint line above them: `loadArt()` clamps each texture's wrap mode (WebGL
  repeats 64x64 textures, so smoothing bled the opaque bottom row onto the top edge). Seen on Reef Defense's
  seaweed and rocks; applies to every game.
- Reef Defense: the trail gets a darker sand rim and side, so it reads as a sandbar instead of flat tiles; three
  decor pieces that sat under the Pearls chip, the wave button and the trail rim are gone. Perf 59.3 fps (59.4).
- Target Shoot: the painted trees moved to the sides and the cloud into the gap above the targets, so no
  target stands in front of them. Perf 59.9 fps.
- Boat Race: ships no longer sail through each other. A rival takes the other line when its pick is busy
  (`clearLine`) and, boxed in on both, holds station behind the ship ahead (`holdBack`); both tested. Perf 59.1 fps.
- Class reef picture: static scenery under the items (distant ridges, light rays in deep water, bubbles,
  pebbles and ripples on the sand), so a reef with few things on it still looks like a place.
- My progress: badge text lines up at the top of each card. Class reef: "1.5 / 2 ★" no longer wraps the star
  onto its own line on phones.

## Demo mode and Gemini - `demo-gemini`

- **`npm run demo`**: the real app on the in-memory database (`e2e/supabase-mock.ts`) at
  `http://localhost:5199/?demo&as=teacher`, no sign-in or network. In demo mode the class is shared by every tab
  through localStorage: a play finished in the student tab shows in the teacher tab, which reloads when you switch to
  it (only after a write; reading never reloads the other tabs, `READ_ONLY_RPCS`). A demo bar (bottom right) switches
  teacher/student in one tab and resets the demo. Each tab keeps its role across reloads (sessionStorage). The smoke
  test doesn't set `?demo`, so it is unchanged. Guide and a 10-minute script: `context/demo.md`.
- **Gemini for worksheet import**: `draft-questions` calls Google Gemini when the `GEMINI_API_KEY` secret is set
  (`gemini.ts`: REST `models.generateContent`, PDF inline, `responseJsonSchema`; model `GEMINI_MODEL`, default
  `gemini-flash-latest`), else Claude as before. Same prompt, schema, teacher messages and draft give-back. Tested
  against a stand-in fetch (22 checks) and the real endpoint with a fake key; not yet with a real key. The import
  screen now says "AI drafts questions". Privacy note: use a paid-tier Gemini key.

## Puffer Launch - `puffer-launch`

- **Puffer Launch**, the ninth arcade game: each answer is a sandcastle. Pull the puffer fish back in the coral sling
  and let go; a longer pull flies farther and always lands on exactly one castle (a short or forward pull springs
  back without answering). Taps on a castle and keys 1-4 launch straight at it; ← → aim and Space launches. The
  answer is sent at launch; the hit (tower tumbles, ✓, pop-up) and the score wait for the puffer to land, and the
  next question comes the usual 800 / 1500 ms after landing. Reduced motion: no flight, tumble or physics, the
  puffer is simply at the castle and a right answer's tower is gone.
- **Physics** (Matter.js, already in the Phaser bundle, turned on only in this scene's own config): the flight is
  still a scripted arc, so the puffer always lands on the castle it was aimed at, and on landing the physics world
  takes over at the puffer's landing speed. Right: the tower, battlements and flag become bodies and tumble across
  the sand (and onto neighbouring castles). Wrong: the castle holds and the puffer bounces off it. Knocked pieces
  sink and fade when the next question comes; the answer sign never moves.
- **Three kinds of shot** (`layoutSlots` / `pickLayout` in `launch.ts`): questions take turns between a **row** of
  castles (aim by how far you pull), a **tower** of stacked floors (aim by angle: pull lower to fly higher) and
  **steps** that climb to the right (both). Aiming is one rule for all three: pull length sets how far, pull angle
  how high, and the nearest answer on the axes the layout uses is hit, so every launch still picks exactly one
  answer; ← → / keys 1-4 / taps work in every layout. Knocking out a tower floor brings every floor above it down
  (each floor's container, sign and all, follows its physics body); a step block is shoved off its column. The
  first question is always a row (the tutorial's), and answers too long for the smaller block signs (26 px, at
  most 20% smaller) stay in rows. The first stacked layout in a game shows "Pull lower to fly higher!".
- **First-play tutorial**: the first time on a device (`koral.tutorial.puffer-launch` in localStorage), a demo
  before the first "Ready?" shows a hand pulling the puffer back to the near castle, then farther to the far one,
  and letting go. "Got it!" (or Space / Enter, on release so it doesn't skip "Ready?") dismisses it; the
  question's clock hasn't started. Reduced motion: one still picture. The perf harness skips it unless `tutorial=1`.
- **Look**: its own art, painted once per game into canvas textures (`art.ts`): a sunlit lagoon with light rays and
  reef layers, rippled sand with shells, shaded bucket-built sandcastles with coloured flags, a coral sling with a
  seaweed band, a shaded puffer with a flight shadow and bubble trail, and the aim shown as a line of bubbles.
  Smaller scale: the castles stand about twice as far from the sling, with the answers on 26 px signs in the sand.
- Rules (castle spacing, aiming, the flight arc and landing speed, label fitting, the tutorial demo's poses,
  timing) in `puffer-launch/launch.ts`, and the tutorial flag in `tutorial.ts`, both tested.
- Tests: DB behaviors (a teacher creates a Puffer Launch game through RLS; a student loads it, answers right,
  wrong and timed out, and finishes).
- Enum migration `20261207000002_puffer_launch_template` (`add value if not exists`: the hosted project already has
  the value from an earlier run of this branch, so there it only records the migration; renamed from
  `20261203000002` after `main` moved on). Measured at
  59.7 / 59.7 fps (WebGL, 4x throttle, two passes), 59.7 with reduced motion.

## Known-issues sweep - `known-issues`

- `listPlaySessions()` and `listGamesForClasses()` read their ids in batches of 100 (`readInBatches()` in
  `paging.ts`, merged back into one query's order), like `listPlayAnswers()`: a class with hundreds of games no
  longer risks a request URL the gateway refuses.
- Results now picks a student's best play the way the leaderboard does (earliest on ties), so both screens show
  the same play's points and time.
- A game whose template this version doesn't know (one saved by another branch on the shared database, like the
  hosted "TEST 1" class's Puffer Launch game) crashed the teacher dashboard, student home and progress page right
  after sign-in. It now lists and plays as a Quiz (`isKnownTemplate()` / `playableTemplate()` / `templateInfo()` in
  `templates.ts`), with a test that renders the games list with one.
- `known-issues.md` brought up to date: grades 3-7 and the SOL bank are in, the arcade games' twists, the two
  fixes above, and why the typed-answer lowercasing difference stays.

## Target Shoot: a shooting gallery - `target-shoot-art`

- Rebuilt as a carnival shooting gallery with Kenney Shooting Gallery art: a wooden stall with curtains, answer
  targets on metal sticks behind the grass, water rows in front. While a question is open, ducks glide along the
  water; tapping one knocks it over for the game's duck count (a bullseye duck counts 2, faster each stage). The
  finish says how many were hit. Answers, points and cosmetics (ring colours, crosshair colour) are unchanged.
  Rules in `target-shoot/gallery.ts` with tests. Perf: 59.5 fps (baseline 58.5).

## Boat Race: a top-down race round an island - `boat-race-art`

- Rebuilt like the racers kids know, with Kenney Pirate Pack ships: laps round an island, right answers fill the
  sails (a boost, longer for a Big question), and each lap has four marks with a wind gust on one line and a
  rock on the other (switch with Space, ↑/↓ or a tap on the sea). Rivals keep it close with a rubber band. The
  lap and place show while racing; the finish says the place. Points, stars and coins are unchanged.
- Sail cosmetics paint their stripes onto the Kenney sail; the hull cosmetic tints the hull. Reef Defense now
  loads only its own images. Rules and a race simulation in `race.ts` tests. Perf: 58.9 fps (baseline 58.5).

## Reef Runner: pearls to collect, creatures to dodge - `reef-runner-pickups`

- Between gates (after the reading time), Kenney pearls, eels and pufferfish come down the lanes: collect pearls,
  dodge the creatures (a hit knocks a pearl loose). The count shows in the field and on the finish line; points,
  lives and the streak are unchanged. Rules in `reef-runner/pickups.ts` with tests. The Kenney loader moved to
  `src/games/shared/kenney.ts` (`loadArt(scene, names)`). Perf: 60 fps (40 s pass).

## Reef Defense: real art and genre play - `reef-defense-art`

- First game on real art: Kenney CC0 sprites (Tower Defense Top-Down and Fish Pack), bundled under
  `src/games/assets/kenney/` with the licences and `CREDITS.md`; only the images used are copied in.
- Plays like the tower defense games kids know: a sandy trail on a grid, seven build pads, four towers (dart, cannon
  with splash, bubble net that slows, rocket that ignores armour) with upgrades to level 3 and selling for half,
  waves on a countdown with an early-send button, and fish kinds that arrive over the waves (fast, splitting,
  armoured, a pufferfish boss every fifth wave). Points, stars and coins are unchanged. Perf: 59.4 fps.

## Reef Defense becomes a real tower defense - `reef-defense-td`

- First of three flagship rebuilds (Reef Defense, Boat Race, Target Shoot). Urchins walk a winding path to the reef;
  right answers earn pearls that build or grow coral towers on five rocks (tap a rock; an unspent pearl builds
  itself when its wave sets off); towers fire on their own; each answer sends a wave and a Big question a boss
  starfish. The reef's health is the scene's own ending; points, stars and coins are unchanged (answers only).
- Rules in `src/games/reef-defense/defense.ts` (path, waves, tower stats, targeting, auto-build, outcome) with tests.
  Perf: 59.6 fps (threshold 56.7).

## Reef world stops pulsing - `reef-idle-phase`

- Reef World items ran their idle motion (chest glints, breathing corals) on one shared clock, so a reef with many of
  the same item swelled and shrank as one. Each item's clock is now offset by its position (`placed.ts`).

## Tries: the two gaps - `tries-gaps`

- Migration `20261207000001_finish_within_tries.sql`: a trigger checks the try limit again when a play finishes,
  under a per-student, per-game advisory lock, so plays started together can't all finish past `max_attempts`
  (practice exempt). Behaviour check: two plays started together, the second finish is refused.
- End screen: when the game is out of tries or closed, "Play again" is replaced by the reason ("No tries left"), from
  the same `playLock()` the home uses (recomputed after the play is saved). Component test in `EndScreen.test.tsx`.

## Play limits - `play-limits`

- Teachers can set, under a game's more options, an opening day, a closing day and how many tries each student
  gets (blank = no limit). Migration `20261207000000_play_limits.sql` adds `opens_at`, `closes_at` and
  `max_attempts` to `game_instances`; `start_play()` refuses a play before it opens, after it closes, or once the
  student has that many finished plays. Practicing missed questions is never limited.
- Student home: a locked game's card is greyed and says "Opens Dec 9", "Closed" or "No tries left" (`playLock()` in
  `src/lib/playLimits.ts`, mirroring `start_play()`), and Play next skips it.
- Hosted: the SOL bank (`20261206000006`) is loaded (1,049 rows, checksum matches the repo) and recorded as applied.

## Kids' home and end screen - `kids-home`

- Student home: one big **Play next** card (the soonest-due game not played yet: cover, title, due date, a large
  Play button) replaces the sentence that named it; the streak is a row of dots (one per day, up to a week) with the
  count; the class reef shows the next unlock as "Next: Starfish, ..." with a bar toward its star average (teachers
  keep the full sentence).
- End screen: the practice list folds into "N questions to practice", already open when practicing is the next
  step, so the result and stars read first.
- Smoke test: the tour's "Next" button is matched exactly (the card's "Play next" also contains "Next").

## Virginia SOL bank and practice tests - `sol-bank`

- The bank has 1,049 questions (was 651): grades 6 and 7 in every subject (math strands NS, CE, MG, PS, PFA; English
  RV, RL, RI, LU; Science 6 and Life Science; US History 1865-present and Civics and Economics), plus Virginia
  social studies for grades 3-5 (ancient civilizations, Virginia Studies, USI exploration). Topics name their SOL
  strand. Math answers come from new generators (integers, ratios, percents, exponents, one- and two-step
  equations, proportions, mean). Migration `20261206000006_question_bank_update.sql`.
- The questions are original. VDOE's released tests may be copied by Virginia public school educators for
  non-commercial classroom use, which doesn't cover a bank every teacher shares; a teacher can still import a
  released test into their own class with the worksheet tool.
- **SOL practice test:** in the bank picker, pick a grade and subject and "SOL practice test (20)" selects one
  question per strand in turn (`practiceTest()`, unit tested; the smoke test adds one).

## Grades 6 and 7 - `grades-6-7`

- Classes, the question bank and saved questions accept grades 3-7 (migration `20261206000005_grades_6_7.sql`;
  `GRADE_LEVELS` in `types.ts`, and every grade picker renders from it). Behaviour test: a grade 7 class is
  fine, grade 8 is refused. The SOL bank content for grades 6-7 follows in `sol-bank`.

## Phone hint - `phone-hint`

- On a phone held upright, the game player says "Turn your phone sideways for bigger answers." (CSS only,
  `play.css`). Sideways every arcade game fits; upright, Fish Catch's fish were about 47x20 px and overlapped.

## Stages inside a round - `stages`

- A round of 6 or more questions is played in thirds: stages 2 and 3 open with a "Stage 2 of 3" notice, and the
  per-game twists get busier each stage (game-design §3.2). Not in endless games. upgrade-plan chunk 7 and 8.1
  marked done.

## Per-game twists - `game-twists`

- Fish Catch: fish swim faster with the streak and a wrong tap scatters the school. Target Shoot: targets
  sway in the second and last thirds of a round. Bubble Pop: bubbles drift faster each third. Boat Race: rivals
  push harder while you're on a streak. Visual only, off with reduced motion where they move; rules in
  `src/games/shared/twists.ts` and `race.ts` with tests (game-design §3.2). Perf within budget (perf-baseline).

## Slow-mo, and the hosted migration history repaired - `slow-mo`

- **Slow-mo:** in a timed game (not Reef Runner), 3, 6, ... right answers in a row give the next question 1.5x the time.
  `submit_answer()` stretches its own time check and the speed-bonus window and returns `slowmo` (migration
  `20261206000004_slowmo.sql`, `play_sessions.slowmo`); the scenes' clock (`start(onExpire, stretch)`), Reef Defense's
  urchin, the Quiz timer and teacher previews follow it. Behaviour and unit tests.
- Hosted migration history: deleted the stray `puffer_launch_template` record; the history now lists exactly the
  repo's migrations (known-issues).

## UI audit and the builder split - `ui-audit`

- Screenshot audit of nine screens at Chromebook and phone sizes (qa-evidence.md). Fixed the student header
  overflowing a phone (Sign out cut off, the page scrolling sideways): its page links wrap to a second row.
- `QuestionBuilder.tsx` (876 lines) loses the answer rows to `QuestionChoices.tsx` (choices, accepted answers,
  items, pairs, and "+ Add choice"); the builder keeps the state, focus and keyboard logic. No behaviour change.

## Reef Defense - `reef-defense`

- A new arcade game: one spiky urchin per question drifts along a lane toward the reef. Each coral tower carries an
  answer; tap the right one (or press 1-4) to fire a bubble that pops the urchin. A wrong tower's bubble fizzles and
  the right tower lights up. With a timer the urchin reaches the reef just as time runs out; without one it stops
  short and waits. Nothing is lost when it arrives (game-design §1.6).
- Built like the others: one painted background plus one small reef texture, one atlas (urchin, tower), a pooled
  bubble, reduced motion (no drift, spin or bubbles; the urchin just disappears), rules in `defense.ts` (tested).
  Plays typed questions in the answer panel too.
- Migration `20261206000003_reef_defense_template.sql` (enum value only), cover, template card, perf harness entry:
  59.7 fps on SwiftShader WebGL at 4x throttle.

## Typed answers in the arcade games - `arcade-typed`

- Typed word and number questions (no picture) now play in every arcade game except Reef Runner, which never stops
  moving. The scene skips drawing them and sends `typed-question`; React's `TypedAnswerPanel` shows the prompt and an
  answer box over the canvas and sends `typed-answer`. The scene times, locks and grades it like a tap (timer, speed
  bonus, Big question, combo), and the panel shows Right / Not quite with the answer.
- While the panel is up the game's keys are off (and Phaser's capture of arrows and Space), so the student can type.
- `playsInArcade(question, template)` / `templateFits()` decide it; the game picker greys out only the games that
  can't play a set. Template cards list "typed word or number". The smoke test previews Fish Catch with a typed question.

## Big questions and the shield - `stages-powerups`

- Every fifth answer in a play is a **Big question**: base and speed points count double (game-design §3.1).
  Arcade games show "Big question! Double points"; Quiz labels it.
- Reef Runner with lives: 5 right in a row earns a **shield** that absorbs the next wrong answer (no life lost).
- Server-side in `submit_answer()` (migration `20261206000002_big_questions_shield.sql`; it now returns `big`,
  `shield`, `shielded`), mirrored by `scoring.ts` and teacher previews; behavior and unit tests cover both.
- Skipped from the plan: slow-mo (the server checks timing, so it would need a server-side time extension) and
  per-game twists (each is a scene change measured against `perf-baseline.md`; left in the backlog).

## Set labels, my question bank, and sharing - `teacher-bank`

- Question sets have a **subject** and up to five **tags** (teacher-only; set under the title in the builder). New
  game groups your saved sets by subject and shows their tags. Stored as `game_content.subject` / `tags`, not in the
  question-set JSON, because `get_game_for_play` passes set-level JSON keys to students. Changed with
  `label_question_set()`; `save_question_set()` now carries them to a new version.
- **Save to bank** on any question keeps a copy in the teacher's own bank (`teacher_questions`; pictures stay
  behind, since other teachers can't read the teacher's picture folder). From the question bank now has three
  sources: Koral bank, My questions (share, unshare, delete) and Shared by teachers. Filter by grade, subject, tag
  and search; added questions are editable copies.
- RLS: a teacher reads their own and every shared question; students and signed-out users read none (answer keys).
  Content can't be changed once saved (only labels and sharing), at most 2000 per teacher, and saved questions go
  with the teacher's account.
- Migration `20261206000001_teacher_bank.sql`, behavior tests, `src/lib/labels.ts`, `src/lib/teacherBank.ts`,
  `SetLabelsFields`, `SavedQuestionList`; the smoke test saves a question, finds it under My questions, and adds a
  shared one.

## Background music and the timer tick - `game-music`

- Every arcade game plays its own quiet loop while you play (`src/games/music.ts` builds a pentatonic tune from the
  scene key, so it's the same each visit and different per game; `startMusic()` in `sound.ts` plays it). It stops
  on the end screen, and the mute button silences it with the effects.
- With a question timer, a soft tick sounds each second for the last three.

## Impeccable doctor - `impeccable-doctor`

- `.impeccable/design.json` (the design panel's copy of DESIGN.md) caught up with DESIGN.md: the three newer colours
  (`on-navy-text`, `on-navy-muted`, `selection`) and the longer App-Size Title Rule.
- Hosted: `20261206000000_game_is_mine_private` applied and recorded; known-issues updated (and `draft-questions` is v3).

## First-visit walkthrough - `walkthrough`

- New teachers (once they have a class) and new students (once they've joined one) get a short tour of their
  screen: the page dims, a teal ring glides to each part, and a card says what it's for, with a step bar,
  Back / Next / Skip tour, arrow keys and Escape. Teacher: classes, the class summary, the code, the class
  switches, the tabs, + New game, Account. Student: home, today's review, games, the reef, coins, My progress,
  Reading. Steps whose part isn't on screen are skipped (phone layout, no review today).
- The tour is a native modal `<dialog>`: focus starts on Next and stays in the card, the page behind is inert,
  each new step is announced, and focus returns to the button that started it.
- Seen once per device (`koral:tour-<id>` in localStorage); replay from Account -> Take the tour (teacher) or
  Take the tour on student home. No motion under reduced motion.
- `src/lib/tour.ts` (card placement, seen flag; tested), `Tour.tsx`, `tourSteps.ts`, `styles/tour.css`, new
  `--scrim` token. The smoke test walks both tours; other smoke steps and the landing screenshots mark them seen.

## Lock down game_is_mine - `lock-game-is-mine`

- Migration `20261206000000_game_is_mine_private.sql`: signed-in users can no longer call `game_is_mine()` through
  the API (Supabase security advisor). Only security-definer functions use it, and they run as the owner.
- The other RLS helpers (`in_class`, `is_teacher`, `teaches_class`, `is_my_student`) stay callable: 17 policies run
  them as the signed-in user, and moving them to a private schema would mean rewriting 21 functions for no
  real gain (they only ever answer about the caller). The advisor's remaining warnings are the intended RPCs.

## Generated database types and migration deploys - `generated-types`

- `src/lib/database.types.ts` is generated from the migrations (`npm run types:gen`, `scripts/gen-types.sh`,
  Supabase CLI 3.5.0). The database CI job regenerates it and fails when the committed file differs.
  The generated file adds what the hand-written one left out (`class_members`, relationships).
- **Bug found by it:** placing a building on a plot and adding water left `at_x`/`at_y` out of `buy_reef_item`, so
  PostgREST matched no function (`PGRST202`) on the hosted project. They're now sent as null. The e2e mock didn't
  catch it because it doesn't match arguments the way PostgREST does.
- New workflow **Deploy database**: `supabase db push` on merge to `main` when migrations change, once the
  `SUPABASE_DB_URL` secret is set (see [deploy.md](deploy.md)).

## Worksheet import: PDF only, on Sonnet - `worksheet-pdf-only`

- `draft-questions` takes only a PDF and calls `claude-sonnet-5-5` (was `claude-opus-5-5`; same effort, JSON
  schema and refusal fallback). Photo upload and pasted text are gone from the function and the builder; a
  non-PDF is refused in the browser ("Use a PDF.") and by the function.
- Smoke test: a PNG is refused before the PDF drafts. Redeployed to the hosted project after merge.

## Repo cleanup and context refresh - `repo-cleanup`

- Removed `context/reef-world-plan.md` (the finished Reef World build plan; the design and the changelog keep the
  record) and `supabase/functions/.gitkeep`. `.gitignore` now ignores local tool installs and output (`.claude/`,
  `.github/agents|hooks|skills/`, Impeccable mocks, `Claude outputs/`, stray `deno.lock`).
- Brought every `context/` doc up to date with `main` and the hosted project: status (seven arcade games,
  worksheet import deployed, three required checks), known-issues (one hosted-database entry: `goal_progress` and
  `attempt_details` now recorded in the hosted migration history, `puffer-launch` from the unmerged `puffer-launch` branch already applied), a fresh
  roadmap "Next up", shipped backlog items struck, the architecture migration table in filename order with the
  three missing migrations and the privacy/draft RPCs, and the README's CI section.

## Reef Runner: swimming through a reef - `reef-runner-graphics`

- Coral walls line both sides of the reef (brain coral, table coral, staghorn, tube sponges) with sea fans
  swaying on them. They pass 1.6x faster than the floor because they are closer (parallax), and each piece
  that scrolls away comes back as a different one, so the scenery keeps changing.
- Plankton specks drift through the water, faster still, and keep drifting while an answer is graded.
- Every 6-11 s a school of six fish, in one of four colours, swims across the reef under the gates.
- Reduced motion: the walls move with the floor (no parallax), the fans are still, and there are no plankton
  or fish.
- To keep the frame rate, the edge shading strips were removed (the walls frame the sides now), and the
  floor has 7 decorations instead of 10.

## Art update for every game - `reef-runner-graphics`

- A shared art kit, `src/games/shared/art.ts`, gives all seven arcade games one look. Still all drawn in code.
  Gameplay, grading, controls, and cosmetics are unchanged, and so are the right/wrong colours and ✓/✗ marks.
  - **Backgrounds:** one painted texture per scene (`paintSea`): light shafts, a far reef, kelp, caustic sand
    with ripples, shaded rocks and coral, and darker edges. Angler Light gets a deep sea with marine snow.
  - **Prompt and HUD:** the prompt panel has a soft shadow and a teal edge. A see-through HUD bar shows progress
    on the left and the score in a pill on the right, with the combo badge in the middle.
  - **Target Shoot:** glossy targets with a raised lip. **Fish Catch** and **Angler Light:** fish with shading,
    scales, a gill, a dorsal fin, and shiny eyes. **Bubble Pop:** soap-film bubbles with a rainbow rim.
    **Pearl Drop:** glossy pearls and a painted, ridged clam. **Angler Light:** a painted angler fish whose lure
    pulses and casts a soft light. **Boat Race:** a painted sky, sun, islands, and sea, shaded boats and finish
    pole, lane ropes, and raised buoy cards.
  - Ambient bubbles in every underwater game (not with reduced motion).
- Reef Runner now builds its atlas with the kit too. Its own changes are below.

## Reef Runner art update - `reef-runner-graphics`

- New look for Reef Runner, still all drawn in code (`src/games/reef-runner/art.ts`). Gameplay, pacing,
  grading, and controls are unchanged.
  - **Reef:** a sandy floor with ripples, pebbles, and caustic sunlight. Shaded coral, rocks, starfish, sea
    grass, and anemones, with soft shadows. Deeper water at the sides.
  - **Turtle:** a scute shell with a highlight (shell cosmetics still recolour it), shaded flippers that paddle
    from the shoulder, a bobbing head, a soft shadow, and a trail of bubbles.
  - **Gate cards:** raised coral tiles with a darker lip and a soft shadow, swaying kelp posts, and a beam of
    light up the turtle's lane.
  - **HUD:** a see-through bar with a teal edge. Points sit in a pill, and streak bubbles are glossy and pop in
    as they fill. "Ready?" and "Go!" show in a pill banner. Life icons use the player's shell.
- Reduced motion turns off the new movement: the wake, kelp sway, beam fade, bubble pops, and banner pop.
- Performance: the same average fps as before on throttled software WebGL. See perf-baseline.md, "Reef Runner
  art update".

## Attempt history - `attempt-history`

- Migration `20261203000001_attempt_details.sql`: `play_answers.elapsed_ms` (the time the points were worked out
  from), `speed_points`, and `streak_points` (the base is the rest); `submit_answer` records them. Its body is the
  teaching-loop definition with only those lines changed. Answers saved earlier have none of the three.
- Student profile: the Games table's play count opens **Attempts** for that game: every play, newest first; open
  one to see each question with their answer, the right answer, right / wrong / time ran out, the points and their
  split ("750 (500 + 250 speed)"), and the time taken. Each play loads the question set version it was played
  with. `src/lib/attempts.ts` (`attemptRows`, `formatSeconds`), `listAttemptAnswers()`, `getQuestionSetVersion()`.
- Tests: DB behaviors (exact time and split for right, wrong, and timed-out answers; Reef Runner streak bonus;
  base + speed + streak always adds up; a deliberately dropped streak split was caught), unit tests for attempt
  rows, component tests for the history. The e2e mock records time and split; `?demo` profiles show them.

## Hosted database and CI checks - 2026-12-02

- Applied to the hosted project: `abuse_limits`, `student_privacy`, `pearl_drop_template`, `angler_light_template`
  (recorded under their repo versions); `draft-questions` redeployed. The purge job is scheduled.
- The `main` ruleset now requires all three CI jobs, including the browser smoke test.

## Completed means the goal was met - `goal-completion`

- Migration `20261203000000_goal_progress.sql`: `play_meets_goal(play, game)` holds the goal rule (game-design §9)
  once, `game_goal_status()` uses it and now lists only the students a group game is for, and
  `class_goal_progress(class)` returns when each student's first play that met each game's goal finished
  (teachers see their class, students themselves).
- The roster's Assignments table, the gradebook CSV, and student profiles show **Completed** only when the goal was
  met by the due date, **Late** when it was first met after it, and the new **Goal not met yet** when the student
  played without meeting it (before, any finished play counted as Completed). Statuses wait for the progress to
  load instead of flashing "not met"; the gradebook download waits too.
- Tests: DB behaviors (first play that met the goal, practice never counts, late, group games, privacy,
  agreement with `game_goal_status`; two deliberate breaks caught), `assignments.test.ts` for the new rule. The e2e
  mock answers `class_goal_progress`; `?demo` gives Fractions an 80% goal so the roster shows the statuses.

## app.css split by screen - `split-css`

- `src/app/styles/app.css` (4,321 lines) is now an ordered list of `@import`s: `base`, `shells`, `teacher`, `reef`,
  `results`, `question-builder`, `student`, `play`, `game-setup`, `level-end`, `responsive`. The built CSS is
  byte-identical to before, so nothing looks different.

## Two new games: Pearl Drop and Angler Light - `new-games`

- **Pearl Drop**: answers sink as pearls in their own columns; slide the clam under the right one (← →, drag or tap a
  column; ↑ or a tap on the clam catches it now). Rules in `pearl-drop/pearls.ts`, tested.
- **Angler Light**: answers are fish in the dark deep; the angler's lure lights the nearby ones. Tap a fish, or steer
  and press Space. Rules in `angler-light/angler.ts`, tested.
- Every fish stays readable; the light only adds a glowing outline. Reduced motion: pearls hang still, fish don't bob.
- Design checks (taste lint in app mode: 0 FAIL; impeccable source scan: 0 findings): no emoji on the game canvas
  any more, since some Chromebooks lack emoji fonts. Reef Runner's lives are small drawn turtles, Boat Race's places
  are plain words, and the combo badge reads "3 in a row!". Full-height screens use `100dvh`, not `100vh`, so mobile
  toolbars don't cut them off. Deliberate shadows, the ocean gradient and the student fish colours are marked as
  intentional. Run the taste lint with `--app` (Koral is an app, not a marketing page).
- Enum migrations `20261202000002` and `20261202000003`. Both measured at 59.9 fps (WebGL, 4x throttle).

## Smaller first load - `perf-health`

- The landing/sign-in pages, the student pages and the teacher dashboard are loaded on demand (`lazy()` in
  `App.tsx`), so each visitor downloads only their own screens. Main bundle 664 kB -> 451 kB (188 -> 129 kB gzipped);
  a student's first load is about 100 kB smaller, and the question builder and insights reach teachers only.
- The question builder's pure helpers (`withoutChoice`, `kindOf`, `rowLimits`, `draftAnswer`) moved to
  `questionSetDraft.ts` with tests.

## Student names and data - `student-privacy`

- Classmates see a short name, "First L.", in the leaderboard, reef and reef world (`classmate_name()`), never the
  full account name; this includes the teacher's reef view, which may be on a projector.
- Roster rows get a **More** menu: **Change name** (the student can't change it back), **Flag name** (hidden from
  classmates as "A classmate"; the student's home asks them to choose a new name, which clears the flag),
  **Remove from class**, and **Delete their data**. That last one deletes their plays, answers and reviews in the
  class, and the whole account if they're in no other class.
- A trigger tidies every name change (1-40 letters) and stops students changing a name the teacher set.
- Teachers can delete their own account (sidebar, Account menu; type DELETE to confirm).
- Retention: `purge_old_data()` runs daily on Supabase (pg_cron): error reports 90 days, question timings and
  worksheet draft records 30 days. See [privacy.md](privacy.md).

## Attempt limits and draft-questions hardening - `abuse-limits`

- `join_class`: at most 10 wrong codes per student in 15 minutes (`join_attempts`), so class codes can't be guessed.
  A wrong code now returns no class instead of raising (an exception would undo the record); the app shows the
  same "No class has that code" message.
- `client_errors`: at most 30 reports per user an hour; extra ones are dropped quietly by a trigger.
- `draft-questions`: a call that produces nothing usable (rate limit, unreadable file, refusal, cut off at
  `max_tokens`, bad JSON, timeout) gives the teacher's daily draft back through `release_worksheet_draft()`, which
  only the service role can call. Errors are told apart by type, the call gives up after 110 s (before the edge
  function limit), and token usage is logged per draft.

## Security headers and reading options - `csp-reading`

- **Content-Security-Policy** in `vercel.json` and `public/_headers`: scripts, fonts and styles only from the app,
  images and API calls also from `*.supabase.co`, no framing. `npm run e2e` serves the app with `vercel.json`'s
  headers, so anything the policy blocks fails the smoke test; a unit test keeps the Netlify copy identical.
- Fonts are bundled (`@fontsource-variable/instrument-sans`, `@fontsource-variable/lexend`,
  `@fontsource/opendyslexic`): no Google Fonts request, so no third party sees students' devices.
- Reading menu: **Letters** is now Standard / Easy to read (Lexend) / **OpenDyslexic** (each shown in its own
  letters); old "easy font" choices carry over. The Phaser games use the chosen font (`gameFont()`), and with
  **Strong colours** every game text gets a contrasting outline (one hook in `QuestionScene`).

## Database advisor fixes - `db-advisor-fixes`

- The RLS helpers (`in_class`, `is_my_student`, `is_teacher`, `teaches_class`) can no longer be called signed out
  (Supabase security advisor); every policy that uses them is `to authenticated`. Behavior test added.
- Index on `coin_ledger (reef_item_id)`: `class_reef_items()` sums each item's spend on every reef load.
- Hosted history table now records the migrations pasted in the SQL editor (through `review_coin_reason`).

## Audit fixes - `code-fixes`

- Teacher insights, student profiles and the student home read answers in batches of 100 plays
  (`idBatches()` in `paging.ts`); one request with every play id outgrew the URL limit after a few hundred plays.
- Games and Reef World re-measure their canvas on any layout change (ResizeObserver), not only twice after start,
  so taps can't land off target after something above the game moves (backlog #52).
- Reef World shows the Reload screen if its code fails to download, instead of an empty box.
- `draft-questions`: the grade sent to Claude is kept to 1-8, and a missing `ANTHROPIC_API_KEY` is reported
  before the teacher's daily allowance is used.
- The e2e mock answers `save_question_set` and the smoke test edits and saves a question.

## Landing page - `landing-page`

- Signed-out visitors at `/` get a front page; **Sign in** (top right) opens the existing sign-in card at
  `/sign-in`, which links back. Other signed-out paths still go to sign-in and return after.
- Real Koral screens only (`scripts/landing-shots.mjs` photographs the `?demo` class at 2x, plus phone-width
  captures served below 860px), labelled as an example class. No quotes, logos or numbers we can't back.
- Reviewed by Impeccable's finish reviewer (fix round applied: first-viewport, phone captures, clean states,
  motion, claims, tokens). New tokens `--on-navy-text`, `--on-navy-muted`, `--selection`; landing type sizes in
  DESIGN.md. Smoke test covers landing -> sign in -> back.

## Product and design records - `design-docs`

- `PRODUCT.md` (who Koral is for, positioning, principles; from a short interview) and `DESIGN.md` ("The Calm
  Harbour": tokens, type, shapes, components, named rules, documented from the existing CSS) at the repo root,
  plus `.impeccable/design.json` for Impeccable's design panel.
- The sign-in tagline uses the app font (it had its own rounded system font, outside the type system).

## Worksheet to questions - `worksheet-import`

- **From a worksheet** in the question builder: upload a PDF or picture, or paste text; Claude drafts up to 30
  questions as rows that go through the spreadsheet import rules; the teacher sees what to check and what was
  left out, then adds them to the set. Spec and deploy steps in [worksheet-import.md](worksheet-import.md).
- Edge function `draft-questions` (Deno, Claude `claude-opus-5-5`, JSON-schema output, server-side fallback).
- Migration `20261123000000_worksheet_drafts`: `worksheet_drafts` and `claim_worksheet_draft()` (teachers
  only, 20 a day), with behavior tests. Not applied to the hosted project.
- The e2e mock answers `functions.invoke('draft-questions')`; a smoke step drafts two questions.

## Reading options - `reading-options`

- A **Reading** menu in the student header with two switches, remembered per device (`src/lib/display.ts`):
  **Easy-to-read letters** (Lexend, loaded only when turned on, with a little more letter, word and line space)
  and **Strong colours** (darker text, muted text and lines through the CSS variables). Applied before the first
  render from `main.tsx`. Not in the Phaser games or the teacher screens yet.

## Answers survive flaky Wi-Fi - `offline-answers`

- A failed answer is retried automatically (1 s, 2 s, 4 s ... about 2 minutes) when the failure is a network one
  (`src/lib/retry.ts`, tested); other errors still fail at once. Safe because `submit_answer()` returns the stored
  answer for a question it already has. The game shows "No internet right now. Your answer will send as soon as
  you're back online." meanwhile. The e2e mock fails `submit_answer` while the browser is offline, like the real
  client.

## Reef World keeps running when your fish changes - `reef-fish-live`

- The student's fish moved from the world's boot data into the `world-live` update: saving a new look swaps the
  swimmer's texture in place instead of restarting the world (you used to land back at Home).
- Two more restarts removed: the reef page reloaded the classmates list after you saved your own fish, and the
  teacher's class reef passed a new empty list on every render while classmates loaded.

## Code fixes - `code-fixes`

- **Phaser out of the main bundle**: `EventBus.ts` imported Phaser for its event emitter, and the reef page
  imports `EventBus` eagerly, so all of Phaser (1.4 MB) was in `index-*.js`. It is now a small typed emitter
  (`EventBus.test.ts`); the main bundle went from 2.0 MB to 648 KB (183 KB gzipped).
- **Quiz no longer loads the arcade player**: `GamePlayer` lazy-loads `PhaserGame` (its chunk went from 61 KB to
  18 KB).
- Root `CLAUDE.md` symlink to `context/CLAUDE.md`; docs drift fixed (status date, bank count).

## UI upgrade, first pass - `ui-upgrade`

Screens checked in a real browser (Playwright MCP, `?demo` mock, 1366x768); the progress bar and switches follow
21st.dev references, rebuilt in plain CSS on native elements (no Tailwind or Radix added).

- **Quiz**: a progress bar with one step per question (green right, red wrong, accent for the current one) and
  bigger answer buttons (64px, 20px text).
- **Class settings**: the leaderboard, coins and reef checkboxes are now switches (`role="switch"`) in cards that
  highlight when on, side by side.
- **Headings**: page greetings and the end-screen title use bold Instrument Sans instead of the thin Instrument
  Serif (easier for young readers; one less font to download).
- **Fixes**: link-styled buttons ("Add to the reef") no longer show an underline; the review card says what it
  means in one short line.

## Cleanup and polish - `cleanup-and-polish`

- **UI pass** (taste skill, app-screen rules, measured with its inspector and linter before and after): page titles
  at app size (32px desktop, 26px phone, the serif kept as the brand face); the class code's "New code" and
  "Close joining" readable on the dark tile (they were navy on navy, 1.1:1); student game cards end level (the
  overdue note moved into the card's footer); Insights opens on who needs help, the reef panel last; the reef page
  puts the reef beside what's new and the free starter so the shop starts on the first screen, and the explore
  button is no longer a full-width bar; star ratings and badges use a drawn star instead of a text glyph; no emoji in
  the app's interface (streak, cheers, goals, badges, shop icons); the violet fish on the sign-in ocean is blue.
  Every screen inspected at 1440, 768 and 390 ends with 0 FAIL; the four remaining warnings are the reef's own colour,
  the game cover art and the shop's long list.
- **Building pictures in the shop**: each building's shop icon is a picture of its own world art
  (`public/reef/<id>.png`), rendered by `scripts/reef-icons.mjs` through the perf harness (new `mode=teacher` hides
  the swimmer). Re-run it when a building's art changes.
- **Code**: the shop is its own component (`ReefShop.tsx`) with its button rule as a tested function
  (`shopLabel` in `reef.ts`); the review coin amounts are used from `review.ts` instead of repeated in the copy;
  nine constants that were exported but only used in their own file are no longer exported; one unused CSS class
  removed.
- **Reef World is immersive**: "Explore the reef world" opens the world over the whole window (`ReefWorldStage`
  renders a portal; the page underneath stops scrolling), with real full screen on a button. A light layer of solid
  buttons sits on top: back, the reef's name and coins, what's new (top left); go to a district, Build, change my
  fish, photo, full screen (top right; one scrolling row along the bottom on phones). Build opens a drawer with the
  free starter, the shop and everything on the reef, and closes itself when placing starts so the plots can be
  tapped. What's selected or being placed floats as a card at the bottom; making your fish is a card over the
  dimmed world. Esc closes the drawer, then leaves. The teacher's world (Insights) uses the same overlay.
- **Several classes on the student home**: a row of class tabs (each with how many games are left to play) shows
  one class at a time, remembered on the device; joining a class switches to it. One class looks as before. The
  `?demo` mock gives the student two more classes to show it.

## Learning that earns - `learning-rewards` (upgrade plan chunk 3)

- **Today's review** (student home): questions a student missed in a scored play come back the next day, then 3, 7
  and 14 days after each right review (then they're mastered); a wrong review brings it back tomorrow. Up to 5 a
  day, grouped by game; a review is a practice round of those questions (hidden from teacher results like any
  practice). `finish_review` moves each due question on and pays 5 coins per right one, at most 25 a day; the end
  screen says "Review done!" and shows the coins.
- **Streak and badges**: home shows "N days in a row" (any finished play, practice included; alive until the end of
  the day after the last play). My progress shows 8 badges for effort and mastery (first game, 10 games, 3 stars,
  3 stars in 5 games, a 30-point comeback, 5 practice/review rounds, 3- and 7-day streaks), worked out from the
  plays (`src/lib/badges.ts`, nothing stored).
- **Class reef goal**: the teacher sets an average of stars, a date and a reward on the class reef panel; students
  see "Class goal: 2.5 stars per student on average by Nov 19 for Extra recess" with a progress bar.
- **Cheers**: a student can cheer a classmate's reef item once a day (not their own); the item card shows its cheers.
- Migrations `20261112000002_review_coin_reason.sql` (coin reason `review`, own file) and
  `20261112000003_learning_rewards.sql` (`review_items`, `review_sessions`, `todays_review`, `finish_review`, the
  goal columns on `classes`, `reef_cheers`, `cheer_reef_item`, `class_reef_items` returns cheers). Tests: DB
  behaviours (review schedule, coins, the daily cap, twice-finished rounds, cheers, goal limits), unit (badges,
  streaks, review grouping, the review end screen), smoke (review round and coins, badges, a cheer, a goal).

## The teaching loop - `teaching-loop` (upgrade plan chunk 2)

- **Review what they missed** (Results): the questions under 70% right are preselected, the students whose best
  play missed any of them are listed, and one button makes a Quiz review of just those questions for just those
  students (answers shown, no timer, due in 3 days). Games can now be for some students
  (`game_instances.student_ids`): others can't see, load or start them, and the class summary, Insights, the roster,
  the gradebook and student profiles only count the students a game is for. The games list shows "For N students".
- **Supports** (roster, per student per class): 1.5x or 2x time (the server's timer and points use it), read-aloud
  on from the start, and fewer choices (the server drops the last wrong choice of 3+ choice multiple-choice questions
  and sends `choiceIds`, the remaining choices' original indexes, so grading is unchanged).
- **Skills**: a question can have a skill (optional field in the builder, suggested from the set; bank questions bring
  their topic). Insights shows class accuracy per skill and each student profile shows theirs, weakest first.
  Answers are matched through each play's game, since question ids are only unique within a set. Skills never reach
  students (`get_game_for_play` rebuilds questions from its allow-list).
- Migration `20261112000001_teaching_loop.sql` (`student_ids`, `class_members.extra_time/read_aloud/fewer_choices`,
  `game_is_mine`, `set_student_supports`, `start_play`, `get_game_for_play` returns `read_aloud`, `submit_answer`).
  Tests: DB behaviours (group games, supports, double-time timing and points), unit (review picks, who missed,
  skills, group games in summary and insights, shuffling with removed choices), smoke (review, supports, skills).

## Class safety and fairness - `class-safety` (upgrade plan chunk 1)

- **Join code**: the teacher can make a **New code** (after a confirmation; the old one stops working) and **Close
  joining** without changing it ("Closed to new students"; students trying to join are told to ask their teacher;
  anyone already in the class can still rejoin). Codes never change on their own, since teachers post them once.
- **Server-side timing**: each question's start is recorded on the server when it appears (`start_question`; the
  first report counts). `submit_answer` treats an answer arriving more than 5 s past the time limit as timed out
  (e.g. the tab was hidden to pause the timer) and won't credit a reported time more than 2 s faster than the
  server saw. Reef Runner paces its own gates and keeps its game timing. Without a recorded start (an old tab),
  the device's timing is used as before.
- **Absent students**: the class reef averages stars over students active in the last 14 days (joined, or finished
  a scored play), so a few absent students no longer hold back unlocks; with nobody active, everyone counts. The
  teacher's reef panel says how many students the average counts.
- Migration `20261112000000_class_safety.sql` (`classes.join_locked`, `refresh_join_code`,
  `play_question_starts`, `start_question`, `submit_answer`, `class_active_students`, `class_reef_average`,
  `class_reef` now returns `active`). Tests: DB behaviours for all three, smoke for the teacher's code controls.

## Cleanup and dependency updates - #47, #42, #43 (2026-11-12)

- Repo cleanup (#47): removed two unused reef helpers (`calmOr`, the `reefClassCap` re-export) and marked
  `reef-world-plan.md` as shipped. The 31 merged local branches were deleted; branches on GitHub were kept.
- Dependabot (#42): jsdom 31.0.0 (major; component tests), playwright-core 1.65.0 (e2e and perf), vite 8.3.6.
  (#43): `@supabase/supabase-js` 2.119.0. Both were updated with `main` and passed CI against the Reef World code
  before merging.
- Migrations `20261111000009` to `20261111000011` (Reef World) were applied to the hosted project.

## Reef World: an explorable reef students swim through and build - `reef-world-data` (#46)

- The class reef is now a big **underwater world** (6000 x 3000 units, Phaser, loaded only when opened): nine
  districts (Home Reef in the middle; Coral Gardens, Sports Cove, Wellness Grotto, Arts Reef, Café Row, Wreck
  Yard, Kelp Forest, Deep Trench around it), each with its own water and sand colours, parallax ridges, smooth
  light shafts, and ambient fish, bubbles and plankton (pooled, only near the camera). 70 **plots** are sandy rock
  shelves for buildings, so even an empty reef has shape. "Explore the reef world" on the reef page opens it; the
  picture and shop stay as before and are the fallback without WebGL.
- **Swimming**: each student swims their own **fish** (4 species, 8 colours, 3 patterns, 6 accessories, made in a
  customizer on the first visit) with WASD/arrows (while the world has focus), Space to dash, a touch joystick, or
  tap to swim there. Classmates' fish drift by with first-name tags. A **minimap** (click to go) and "Take me to"
  buttons for every district; a **photo** button downloads the view.
- **Building**: 23 new buildings (2-3 per district, 25-250 coins, unlocked by class stars) go on plots of their size;
  the plots glow while choosing (or pick one from a list, no swimming needed). The 15 original items are redrawn
  for the world and still go anywhere. Every item has level 2 and 3 detail and a calm idle animation (still for
  reduced motion). Caps are now 8 things per student and 5 per enrolled student per class (40-200). Every student
  gets one **free starter** building per class (bench, beach ball, hammock or lantern), even with no coins.
  The Arcade links to the class's games and the Library to flashcards.
- **New since your last visit** lists what classmates added or upgraded. Teachers (Insights reef): explore the
  world with a free camera, run the **class tour** (every district, then Home), go full screen, remove and refund
  as before, **pause building**, and **hide names** on fish.
- If a device can't keep up (60 frames averaging over 40 ms) the world drops to low detail by itself.
- Migrations `20261111000009_reef_world.sql` (districts, plots, catalogue sizes/districts, 23 buildings,
  plot-aware `buy_reef_item`/`move_reef_item`, caps, `reef_paused`, `student_avatars`, `class_avatars`,
  `reef_last_seen`; existing items move into Home Reef), `20261111000010_reef_starter.sql`
  (`claim_reef_starter`, `reef_starter_claims`), `20261111000011_reef_name_tags.sql` (`reef_name_tags`).
- Code: `src/games/reef-world/` (scene, layers, swim, input, ambient, plots, placed, tour, buildings/ art
  registry), `src/lib/reefWorld.ts` (layout), `avatars.ts` + `avatarsApi.ts`, `fishShapes.ts`, `reefFeed.ts`,
  `capabilities.ts`; components `ReefWorld`, `ReefWorldStage`, `ReefMinimap`, `ReefBuildList`, `AvatarEditor`,
  `FishSvg`. Spec and plan: `reef-world-design.md`, `reef-world-plan.md`. Seed for a demo class:
  `supabase/seed/fake-class.sql` (and `fake-class-remove.sql`).
- Tests: DB behaviours (plots, races, sizes, caps, pause, avatars RLS, starter, name tags), unit (layout, swim
  physics, auto-swim, tour, plots, feed, avatars, fish shapes, art registry), smoke (customizer, swim, "Take me
  to", starter, building on a plot, feed, paused reef, teacher tour and switches), perf (`npm run perf --
reef-world`).

## Reef shop: students build the class reef with coins - `reef-shop`

- The class reef is now built by its students. Class stars still unlock things (`classes.reef_unlocked`,
  thresholds unchanged), but nothing appears by itself: a student spends their own coins on the **reef shop**
  (`/reef/:classId`, "Add to the reef" on the home reef): 12 creatures and plants, 3 decorations (treasure chest,
  sandcastle, shipwreck) and 3 waters (sunlit, twilight, glowing night). They tap where it goes (or "Pick a spot
  for me"), tap anything to **make it bigger** (level 2 costs the price, level 3 twice it), and move their own.
  Limits: 6 placed things per student per class, 40 per class.
- Teacher (Insights reef): select anything to see who added it and what it cost; **Remove and refund** gives
  every payer their coins back. Full screen still works.
- Migrations `20261111000007_reef_coin_reasons.sql` (enum values `reef_purchase`, `reef_refund`, own file) and
  `20261111000008_reef_shop.sql` (`reef_catalog`, `reef_items`, coin_ledger columns, `buy_reef_item`,
  `upgrade_reef_item`, `move_reef_item`, `remove_reef_item`, `class_reef_items`). Catalogue mirrored in
  `src/lib/reef.ts` (a test checks it against the seed). UI: `ReefScene.tsx` (drawings), `ClassReef.tsx` (panel),
  `pages/ReefPage.tsx` (shop), `hooks/useClassReef.ts`.
- Tests: DB behaviours (prices, unlocks, spots, limits, upgrades, move, strangers, teacher refund, rewards off),
  unit (catalogue sync, upgrade cost, water), smoke (student buys and places a chest; teacher removes an item).

## Reef full screen - `reef-fullscreen`

- The teacher's class reef (Insights tab) has a **Full screen** button (browser Fullscreen API) for projecting
  it to the class: the reef fills the screen with the words large underneath; Esc or "Exit full screen" leaves.

## Insights follow-ups - `insights-followups`

- Student profile: a **Practice at home** section lists the student's practice rounds (missed questions played
  from home) with a total ("1 practice round, 2 of 3 questions right"); they stay out of scores.
  `listPlaySessions(gameIds, { practice: true })` returns only practice plays.
- Gradebook CSV gains **Last played** and **May need help** (the Insights tab's reasons, joined with "; ").
- Not done: per-topic strengths, which need topics on teachers' sets (backlog #6).
- Tests: smoke checks the profile's practice line and the CSV's reasons (a seeded practice play in the mock).

## Bubble Pop, the sixth game - `sixth-game`

- New arcade game **Bubble Pop** (`bubble-pop`): each answer floats in a bubble that drifts up and down; tap the
  right one to pop it. Plays multiple choice, true/false and word-bank blanks, with the timer, speed bonus, presets,
  goals and keys 1-4 like the other arcade games. Reduced motion keeps the bubbles still and skips the burst.
- Migration `20261111000006_bubble_pop_template.sql` (enum value only). Registered in `database.types.ts`,
  `templates.ts`, `startGame.ts`, `GameCover.tsx`, the perf harness, and the preset, juice-kit and DB enum tests.
- Perf (`PERF_SECONDS=20 npm run perf -- fish-catch bubble-pop`, SwiftShader, 4x): both 60 fps, p95 16.8 ms,
  worst 33.4 ms, so within 5% of Fish Catch.

## Pictures in questions - `question-images`

- Any question can have a picture (`image`, a path in the public-read `question-images` Storage bucket) and a
  description for screen readers (`imageAlt`). Builder: "+ Add picture" (PNG/JPG/GIF/WebP, under 2 MB), preview,
  description, Remove. The Quiz shows the picture above the question; questions with a picture play in the Quiz
  game (`playsInArcade()`), since the canvas games draw text.
- Migration `20261111000005_question_images.sql`: the bucket (2 MB, images only) and Storage policies (teachers
  upload only into a folder named for their user id; delete their own), created only where Supabase Storage
  exists; `get_game_for_play` adds `image` and `imageAlt` to the allow-list. `src/lib/images.ts` uploads to
  `<user id>/<uuid>.<ext>`; `IMAGE_PATH` validates the path.
- Tests: path and file checks (unit), the allow-list (behaviors), a teacher adding a picture and a student seeing
  it in the Quiz (smoke, with a Storage stand-in in the mock).

## Typed-number questions in the bank - `bank-numbers`

- The question bank can hold typed-number questions: `kind: 'number'` topics in `content/question-bank` reuse the
  arithmetic generators (answers computed, never typed by hand) with their own seeds. 63 new questions in five
  "(type the answer)" topics: grade 3 multiplication facts and addition/subtraction, grade 4 multi-digit
  multiplication, grade 5 decimal operations and order of operations (651 in all).
- Migrations `20261111000003_question_bank_numbers.sql` (`answer` column; a row is multiple choice or a number,
  `question_bank_shape`) and `20261111000004_question_bank_update.sql` (generated upsert of every row).
- The picker shows "(typed)" answers; adding one makes a number question. `npm run bank:build` now requires a
  timestamp, so the applied initial seed is never regenerated. Bank tests re-check every computed sum.

## Student progress and study mode - `student-progress`

- **My progress** (`/progress`, linked from the student header): average, plays, stars (best per game) out of the
  maximum, games played, scores over time, and each game's plays, best and stars, with an improvement line when
  recent plays beat earlier ones.
- **Study mode** (`/study/<game>`): flashcards of the questions the student has answered in that game, with their
  right answers; tap or Space flips, arrows move. No score.
- Migration `20261111000002_study_cards.sql`: `study_cards(game)` returns cards only for questions the student
  already answered and only when the teacher shows answers, so a card never reveals an answer the student
  couldn't already have seen. Behavior tests cover all six answer formats, hidden answers, unanswered questions,
  and strangers. Smoke test opens My progress, studies, and flips a card.

## Put in order and matching - `order-match`

- Two more question types, played in the Quiz game: **put in order** (`items`, 2-6, stored in the right order;
  students move shuffled items up and down) and **matching** (`pairs` of left/right, 2-5; students pick the right
  item for each left from a dropdown). Graded as a whole list, no partial credit; the reveal shows the right order
  or pairs as words.
- Migration `20261111000001_order_match.sql`: `play_answers.answer_list` (in the one-answer rule);
  `get_game_for_play` now shuffles order items and matching rights on the server and sends matching lefts (it is
  `volatile`); `submit_answer` gains `answer_list` (8 arguments) and refuses lists for other types.
- Builder: "Put in order" and "Matching" in the type picker (matching rows have two boxes). Insights show a
  student's wrong order or pairs. Smoke test plays both in the sample Quiz.

## Class reef - `class-reef`

- game-design §11: a shared reef on each student's home (per class) and on the teacher's Insights tab, drawn in
  SVG (`ClassReef`). 12 creatures unlock as the class's average best stars per student reaches 0.5, 1, 1.5, 2, 3,
  4, 5, 6, 8, 10, 12, 15; the next one shows as a silhouette with what it needs. No per-student breakdown.
- Migration `20261111000000_class_reef.sql`: `classes.reef_enabled` (default on; teacher switch "Class reef") and
  `classes.reef_unlocked` (only ever raised, by `finish_play`, so a student leaving never shrinks it);
  `class_reef_average()` and `reef_items_for()` (internal), `class_reef(class)` for members and the teacher.
  Mirrored by `src/lib/reef.ts` (tested). Behavior tests cover thresholds, practice plays not counting, strangers,
  and the reef keeping its items when a student leaves. The reef reloads after a student's new play.

## Hosting setup - `hosting`

- `vercel.json` (Vite build, SPA rewrite to `index.html`, security headers, long cache for hashed assets) and
  Netlify's `public/_redirects` + `public/_headers` with the same rules. [deploy.md](deploy.md) walks through the
  first deploy, the environment variables, and Supabase Auth's URL configuration. No app code changed.

## Quick wins - `quick-wins`

- **Practice what you missed** from the student's home: a card offers "Practice N missed" for the questions missed in
  the latest play and opens a practice round of just those (`GamePlayer` takes `practiceIds`).
- **Read aloud**: a toggle in the game bar reads each question and its numbered choices with the browser's speech
  synthesis (`src/lib/speech.ts`; nothing leaves the device), remembered per device. Scenes emit `question-shown`
  on the event bus; `QuizStage` reports its own.
- **CSV**: Students tab "Download gradebook (CSV)"; the question builder's "Import from a spreadsheet" turns pasted
  Sheets/Excel rows or a CSV file into questions (`src/lib/csv.ts`, `src/lib/questionImport.ts`, tested).
- **Question explanations**: an optional "Why is it right?" (up to 300 characters) on any question. Migration
  `20261110000003_question_explanations.sql` recreates `submit_answer` with an `explanation` result, filled only
  after a wrong answer and only when the teacher shows answers; the student allow-list keeps it out of loaded
  questions. Shown in Quiz feedback and beside each missed question on the end screen.

## Teacher insights - `teacher-insights`

- New **Insights** tab (`/classes/<id>/insights`): students who may need help, each with plain reasons (averaging
  under 60%, one play under 60%, scores dropping 15+ points between earlier and recent plays, a due game not played,
  no plays yet), and class progress over the last 8 weeks (average by week as a column chart, plus plays and
  students who played each week).
- **Student profile** (`/classes/<id>/students/<student>`, linked from the roster and the help list): average, plays,
  games played, scores over time, every game with plays, best, last played and status, **questions to work on**
  with what they answered, and strengths (always right, answered twice or more).
- **Common wrong answers** in each game's Results: the most-picked wrong choice, typed answer (grouped without case
  or spaces), or "Ran out of time", with counts.
- Logic in `src/lib/insights.ts` (tested); `listPlayAnswers` now also loads the chosen choice, typed text and picks.
  No database change. The smoke test checks a flagged student, a profile's missed questions, and wrong answers.

## Phase 0 hardening - `phase-0`

- P1: `listPlaySessions()` is paged, so teacher stats no longer drop plays past Supabase's silent 1000-row limit.
  A shared `allPages()` (`src/lib/paging.ts`, tested) replaces the two hand-written paging loops.
- P3: every screen has a URL (`src/app/router.ts`, a small history-API router, plus `Link`): `/classes/<id>`,
  `/classes/<id>/students`, `/classes/<id>/games/<game>/results`, and `/play/<game>` for students. Refresh, Back,
  and shared links work, and a signed-out visitor returns to their link after Google sign-in. The host must serve
  `index.html` for unknown paths (the smoke test's server now does).
- P4: `scripts/baseline-migrations.mjs <version>` prints SQL that records the hosted project's hand-applied
  migrations in `supabase_migrations.schema_migrations`, so `supabase db push` applies only new ones. Applied to the
  hosted project 2026-11-10 (20 migrations recorded, through `20261110000003`).
- P5: migration `20261110000002_client_errors.sql`: crashes, unhandled errors, failed loads, saves and answers are
  written to `client_errors` (insert-only for signed-in users; read it in the SQL editor), never a third party. A
  top-level error screen replaces a blank page. P2 (who may be a teacher) is deferred.

## Question types and the Quiz game - `question-types`

- Questions may carry a `type`: word-bank fill in the blank (`blank`, plays in every game), typed fill in the blank
  (`text`, 1-5 accepted answers, case and extra spaces ignored), number answer (`number`, "3/4" = "0.75"), and pick
  all that apply (`multi`, exact match). Existing sets are unchanged (no type = multiple choice).
- Migrations `20261110000000_quiz_template.sql` (the `quiz` enum value, alone) and
  `20261110000001_question_types.sql`: `play_answers.answer_text` / `chosen_indexes`; `submit_answer()` grades by type
  (seven arguments; returns `correct_indexes` / `correct_text`), rejects an answer of the wrong kind, and keeps the
  timeout (-1) for every type; `get_game_for_play()` rebuilds each question from an allow-list (id, type, prompt,
  choices) so no answer key can leak. `src/lib/grading.ts` mirrors the grading for previews.
- New Quiz game (`QuizStage`, React only): one question card at a time, tap or keys 1-4 for choices, Check for
  typed and pick-all, the blank filled in on the answer, an optional countdown. The game picker greys out the
  arcade games when a set has typed or pick-all questions and uses Quiz; `GamePlayer` falls back to Quiz too.
- Question builder: a "Question type" picker on each question with rows that fit the type (radio, checkboxes,
  accepted answers, one number); Results show each type's right answer.
- Tests: grading, validation, shuffle and draft unit tests; database checks for every type, wrong-kind answers,
  hidden answers, timeouts and the allow-list; the smoke test plays a Quiz with all four types.

## Question builder - `question-builder`

- Writing and editing questions opens a full-screen builder (`QuestionBuilder`, replaces `QuestionSetEditor`):
  a sidebar lists every question with what it still needs ("Pick the right answer") and jumps to it; each question
  folds to one line (prompt and answer), and picking one opens it and folds the rest; Expand all / Collapse all.
  The Enter-to-next-box typing flow is kept and opens the next question. On phones the list is a strip of numbers.
- Edit questions opens it directly (Back asks before dropping unsaved changes). In New game, "Write new questions"
  or a sample opens it; Done returns to the form, which shows a one-line summary of the questions.
- After a failed save, every question with a problem opens and is marked in the list. Questions nothing was typed
  into are dropped on save instead of blocking it (`dropBlankQuestions`, tested with `questionNeeds`).
- Smoke test: the builder lists the questions, jumps to one, and closes.

## Integration of open PRs - `integrate-open-prs`

- Merged the open PRs into one branch: React and React DOM 19.3.1 (#6, #7), supabase-js 2.118.0 (#5), the
  dev-tools group (#23: jsdom 30, playwright-core 1.64, vitest 5.1, eslint 10.14 and others), the platform plan
  notes (#12), the cosmetics shop (#26), and the two still-new backlog items from `srikar-docs-ci-update`.
- The shop's coins and Shop button sit in a "Your coins" panel beside the student's games; the rewards switch sits
  with the leaderboard switch on the class page; shop emoji replaced with words; status.md describes the three CI
  jobs and what the ruleset requires.

## Cosmetics shop - `r3-cosmetics`

- Migrations `20261105000002_coin_reason_purchase.sql` (the `purchase` coin reason, alone) and
  `20261105000003_cosmetics_shop.sql` (game-design §12): `cosmetic_items` (10 items, fixed prices),
  `student_cosmetics`, `student_equipped`, `coin_ledger.cosmetic_id`, `classes.rewards_enabled` (default on),
  `buy_cosmetic(item)` (balance checked and the purchase written in one transaction, locked per student) and
  `equip_cosmetic(slot, item)`. Nobody writes these tables directly; students read only their own rows.
- `src/lib/cosmetics.ts` mirrors the catalogue (a test compares it with the migration) and gives each item a
  color `look`; scenes read worn items from `GameOptions.cosmetics` and only change colors (turtle shell, sail
  and hull, the catch burst, target rings, crosshair). `src/lib/shop.ts` loads, buys, and equips.
- Student home: a coin count and a **Shop** (`ShopDialog`): every item with its price, Buy, Wear, and the classic
  look per slot. No rarity, random items, limited stock, or nudges. Shown when any of the student's classes has
  rewards on; the end screen hides coins for a class with rewards off. Teachers switch it in the class header.
- Tests: catalogue and shop-state unit tests, shop dialog component tests, DB behavior tests (buy, can't afford,
  can't buy twice, spend down never below zero, equip rules, privacy, the rewards switch), a two-session
  concurrency check (`supabase/tests/concurrency.sh`), and the smoke test now buys and wears an item.
- Perf harness: `cosmetics=id,id` wears items ([screenshots](evidence/r3-cosmetics.jpg)).

## UI/UX pass - `UIUXSrikar`

- New look for the signed-in app (taste-skill "editorial greeting" app style, Koral's own colours): Instrument Sans
  with an Instrument Serif greeting, a sea-tinted ground, tonal panels instead of shadows, brand navy as the one
  filled button (the coral buttons were 2.5:1 contrast), teal only on data. No emoji in the UI.
- Teacher: an open-plane sidebar (logo, classes, New class, the signed-in teacher and Sign out) that folds into a top
  bar with a Classes sheet on phones. The class page leads with the class name and one finding computed from its
  data (`src/lib/classSummary.ts`, e.g. "1 of 4 students hasn't played Fractions, which was due Nov 3"), then four
  tiles: class code with Copy, students, plays, class average. Games are rows with cover art, due date, who has
  played (initials on stable pale tints), the average, Preview, Results, and a More menu for edit, duplicate,
  questions and delete.
- Student: "Hi, Ana" plus what to play next, game cards with large cover art, best score and Play, and a Join
  class panel beside them (above them on a phone until the student is in a class).
- `GameCover` draws flat cover art for each game type; it replaces the emoji icons in the template picker, the
  teacher's list, and the student's cards. The game player is flat navy with words instead of emoji.
- Second pass: first-run screens show what happens next and the four games beside the one action; edit,
  duplicate and question forms name the game; forms share one width; question tools no longer overlap the prompt;
  the phone Students tab no longer scrolls the page sideways (a hidden header label escaped its table frame);
  point totals use thousands separators; the phone game bar fits on one line.
- `e2e/supabase-mock.ts` also takes `?as=new-teacher`, `new-student`, `no-role` and `signed-out` for first-run
  screens, fills in class defaults on insert, answers `join_class` and `set_my_role`, and scopes classes like RLS.
- `e2e/supabase-mock.ts`: two more students and a past-due Fish Catch game with three plays, and students read
  only their own plays (as RLS does), so screens are judged at realistic density.

## QA evidence pass - `q1-qa-evidence`

- [qa-evidence.md](qa-evidence.md): each proposal user story (Must, Should, Nice) mapped to its evidence (DB and
  unit test names, CI runs, frame rates, keyboard and reduced-motion results, screenshots), 11 triaged open
  defects, and a manual checklist for the hosted project.
- New DB behavior tests for the acceptance criteria: roles set once, students can't make classes or read question
  sets, unique join codes and joining (case-insensitive) onto the roster, one student can't read or change
  another's plays, answers, or profile, and editing a played set keeps earlier results. Two deliberate breaks
  (role change allowed, edit in place) were caught.
- `assignments.test.ts` for the roster's per-assignment status.
- Browser smoke test (`npm run e2e`, `e2e/`): the real app against an in-memory Supabase; a student plays Target
  Shoot to the end screen with the keyboard and returns home, a teacher lands on the dashboard. Passed 6 of 6 local
  runs (about 10 s); added to CI as a separate, non-required job.
- Fresh measurements on `main`: fps (all games at 60 on Canvas, within 5% on WebGL on a quiet machine) and
  keyboard-only play in all four games.

## End-of-level screen - `a3-end-screen`

- `src/lib/endScreen.ts` (game-design §7): `endScreenModel(result, previousBest, coinsAwarded)` builds the card:
  "You got 8 of 10 right" (endless: "You got 14 right before your lives ran out"), stars, points for points games,
  "New best!" (stars, right answers, or points beat the previous best play), up to 5 questions to practice, and
  coins with the reason ("+25 coins for 2 new right answers and a new star"), worked back from the coins and stars.
  Practice plays show no stars or coins; previews show local stars and no coins.
- `EndScreen` (React) appears over the game 1.2 s after it ends; stars pop in one at a time (at once with
  reduced motion). "Practice N missed" is the main button when anything was missed, then Play again and Done.
  No shop link or upsell. The scenes keep their short finish moment and no longer draw score panels.
- `PlayRound.finish()` now returns stars, coins, and previous best stars (`play_rewards` after `finish_play`;
  without it the card still shows the score). `previewRound` takes `{ practice }` and computes stars locally.
- Verified in headless Chrome with a stubbed server: first play, a Reef Runner new best with points, and
  reduced motion; Play again clears the card; Exit closes ([screenshot](evidence/a3-end-screen.jpg)).

## Stars and the coins ledger - `r2-coins-ledger`

- Migration `20261105000001_coins_ledger.sql` (game-design §5-§6): `play_sessions.stars` (null for practice),
  the `coin_reason` enum, and `coin_ledger`. `finish_play()` keeps its signature and result, and for non-practice
  plays now sets stars (endless games use `endless_star_rounds`) and pays 10 coins per question right for the
  first time and 5 per new star level. Unique indexes make both pay once, even if `finish_play` runs twice.
  `play_rewards(session)` returns a play's stars, coins earned, and previous best stars; `my_coin_balance()` the
  caller's total. RLS: students read their own rows, teachers their students', nobody writes directly; deleting a
  game keeps its coins. `completed_at` now uses `clock_timestamp()` so plays finished in one transaction keep an order.
- `src/lib/coins.ts` mirrors the formula (worked examples from §6.3 as tests); `playRewards()` and `myCoinBalance()`
  in `games.ts`. Nothing shows coins yet (end screen: A3).
- Behavior tests: first play, finish twice, same-answer replay, practice, a replay fixing 2, a jump to 3 stars,
  milestones paying once, previous best, normal and endless stars, ledger privacy and write protection, and a
  deleted game keeping coins. Deliberate breaks (practice paying, a wrong endless rule) were caught.
- The migration only adds things and keeps `finish_play`'s result shape, so it is safe to apply before merging.

## Teacher form with presets and goals - `b3-teacher-form`

- New and Edit game forms (game-design §8-§10) share `GameSetupFields`: three preset buttons (Relaxed /
  Standard / Challenge, "Custom" when a knob differs), the goal (finish, or 50-100% correct; for Reef Runner
  with lives, how far a play that ran out of lives must get), a collapsed "More options" section (game name,
  reveal answers, shuffles, timer or lives, speed bonus, endless, the endless 3-star target), and a live
  summary sentence. `TemplatePicker` shows each game as a card with icon, description, and question types.
  New games default to Standard (a 30 s timer). Switching game type keeps the preset (`switchTemplate()`).
- Goals and the endless star target are saved (`createClassGame`, `updateGame`) and copied by Duplicate.
- Component tests (jsdom + Testing Library, new dev dependencies): presets, Custom, More options keeping
  values, goal and summary, the finish share, the endless target, and the game picker.
- [Screenshot](evidence/b3-new-game-form.jpg). Dry run of a 10-question game from the bank: 19 actions, saved with the right preset and goal; see
  [authoring-script.md](authoring-script.md) for the steps and the timed usability test.

## Goals in the database - `b2-goal-db`

- Migration `20261105000000_game_goals.sql` (game-design §9, §5.2): `game_instances.goal_percent` (null = finish the
  game), `goal_finish_percent` (default 50), and `endless_star_rounds` (default 2), each with a check constraint;
  `game_goal_status(game)` says per student whether any finished non-practice play meets the goal (computed when
  read, so a changed goal applies at once; teachers see their class, students themselves, others nothing).
- Results view: a Goal column ("✓ Met" / "Not yet") and the goal with how many students met it.
  `goalFromGame()` and `goalDescription()` in `gamePresets.ts`. Teachers can set goals in B3.
- Behavior tests: constraints and defaults, students can't change goals, practice plays never count, finish share
  with lives (exact threshold counts), percent goals, changed goals apply to earlier plays, privacy. Two deliberate
  breaks (counting practice plays, showing other students) were both caught.
- The app now selects the new columns, so apply the migration to the hosted project before running this `main`.

## Juice in the four scenes - `a2-juice-scenes`

- `QuestionScene` (game-design §3-§4): tracks the streak and combo tier, hands each result's effect plan to the
  scene (`onCorrect(choice, result, plan)`, `onWrong(choice, plan)`, `revealCorrect(choice, plan)`), plays the
  combo badge, timeout, and finish effects (confetti, a light shake on a perfect game), adds a "Ready?" pause
  before the first question (reading time, then "Go!"; any tap or key skips to "Go!"), and keys 1-4.
  `src/games/shared/pacing.ts` holds the reading time (moved from Reef Runner) and the key mapping, with tests.
- Target Shoot, Fish Catch, Boat Race: number badges on choices, kit feedback, prompt drawn above effects,
  reduced motion stops ambient loops. Boat Race's own winner confetti is replaced by the kit's finish effect.
  Reef Runner keeps its own "Ready?", steering, and streak meter; its feedback and pop-ups use the kit.
- Kit: pop-ups can start at their own point (`popupAt`) and hold still for 450 ms with reduced motion.
- Perf harness: `manual=1` turns off auto-answering for keyboard checks.
- Verified in headless Chrome: every game in full and reduced motion with no errors
  ([full](evidence/a2-feedback-full-motion.jpg), [reduced](evidence/a2-feedback-reduced-motion.jpg)); keyboard-only
  play (a key skips "Ready?", 1-4 answer, 9 is ignored, Reef Runner steers with arrows); fps within 5% of the
  baseline on WebGL and 60 on Canvas ([perf-baseline.md](perf-baseline.md)).

## Juice kit - `a1-juice-kit`

- `src/games/shared/juice.ts` (game-design §4): `comboTier(streak)` (tiers from 3, 5, and 8 in a row) and
  `effectPlan(event, tier, reducedMotion)`, which returns the effects for correct, combo-up, wrong, reveal,
  timeout, level complete, and perfect as data (hit-pause, squash, wobble, pulse, combo badge, pop-up, banner,
  particles, shake, ✓/✗ badge, total time). Reduced motion drops shake, particles, squash, wobble, and pulses and
  caps tweens at 150 ms.
- `src/games/shared/juiceRunner.ts`: `createJuice(scene, { depth, comboAt })` plays a plan with one particle
  emitter per scene (at most 32 particles), a dot texture generated once, and a HUD combo badge.
- `src/games/shared/motion.ts`: the one `reducedMotion()` check, moved out of BoatRaceScene.
- Tests: tier boundaries, budgets, timing limits (§4.4), reduced motion, determinism, and a source scan that only
  the runner shakes the camera or emits particles. Scenes don't use the kit yet (node A2).
- Verified: every event at every tier played in headless Chrome (SwiftShader WebGL), full and reduced motion,
  with no errors.

## Presets and goals - `b1-presets-goal`

- `src/lib/gamePresets.ts` (game-design §8-§10): `PRESETS` (Relaxed / Standard / Challenge; Standard is the
  default), `presetSettings(preset, template, base?)` (sets the timer and speed bonus, or Reef Runner's lives
  and speed bonus, in stored form), `detectPreset()` (`'custom'` when a knob differs; ignores knobs the
  template doesn't use), the `Goal` type with `goalMet()` (finish share for plays that ran out of lives,
  percent goals, exact thresholds count), and `settingsSummary()` (the sentence under the form; due dates
  read "today", "tomorrow", a weekday within the week, or "Nov 20").
- Pure logic only: the forms use it in B3 and the database in B2. `DEFAULT_GAME_SETTINGS` is unchanged until
  the form switches to presets. No migrations.

## Stars - `r1-stars`

- `src/lib/stars.ts` (game-design §5): `starsFor(correct, total)` (1 star from 50%, 2 from 80%, 3 at 100%,
  integer maths so exact thresholds count), `endlessStarsFor(correct, questions, rounds)` (3 stars at
  `rounds x questions` right answers, 2 at half, 1 at a quarter; default 2 rounds), and `playStars()`.
  Pure logic only: nothing calls it yet; the server copy lands with the coins ledger (R2). No migrations.

## Game design spec - `n1-game-design`

- [game-design.md](game-design.md): the spec for game feel (juice catalogue with reduced-motion variants),
  stars (including an endless rule), coins (first right answers and new star levels only; worked examples),
  the end screen, difficulty presets, goals (including a finish share for games with lives), the teacher form
  and summary sentence, the class reef, cosmetics, and the do-not-build list. No code changed.

## Performance baseline - `n0-perf-baseline`

- `npm run perf` (`scripts/perf/`): a harness page built with Vite outside the app bundle, played through the
  EventBus in headless Chrome (Playwright, `playwright-core` dev dependency) with 4x CPU throttling, 60 s per game.
  Serves the build by request interception, so it opens no port.
- [perf-baseline.md](perf-baseline.md) records fps and frame times for all four games on WebGL (SwiftShader) and
  Canvas. Finding: Reef Runner averages about 47 fps on software WebGL, not 60 (known-issues updated).
- No app code or migrations changed.

## Reef Runner - `reef-runner`

- Fourth game: a sea turtle swims up a reef with one lane per choice; the lane it's in when a gate arrives is
  its answer. Steer with arrows/A-D, keys 1-4, taps, or swipes; ↑ or swipe up answers early. Pacing follows the
  "no fast reflexes" rule: a "Ready?" beat before the first gate, then a continuous swim where each gate takes
  its reading time plus 7 s to arrive (and the speed bonus only starts after the reading time).
- Teacher rules (Reef Runner only, replacing the timer): lives (off or 1-5, default 2) and endless mode
  (questions repeat in new shuffled rounds until the lives run out; the HUD shows a gate count, no rounds).
  Points get a streak bonus (+500 per answer already in the streak, up to +2000); the leaderboard and teacher
  Results rank Reef Runner by points. Students see their best points on the game card and a "New high score!".
- `QuestionScene` gained generic points, lives, endless rounds, and three overridable steps
  (`beginQuestion`, `advance`, `retry`); with lives and endless off the other games behave as before.
- Migrations `20261029000000_reef_runner_template.sql` and `20261029000001_reef_runner_lives_endless_streak.sql`
  (both already applied on the hosted project). Behavior tests cover streaks, rounds, lives, and ranking.
- Verified: database behavior tests on a fresh database; 41 unit tests; browser checks of continuous and
  endless play, out of lives, level complete, the retry path, and all three other games on the new base.

## Branch protection - `srikar-docs-protected-main`

- GitHub ruleset "Protect Main" turned on (PR required, both CI jobs required, no force pushes or deletions).
  README and CLAUDE.md describe the branch and pull request workflow.

## CI database tests - `srikar-ci-database-tests`

- New `database` CI job: applies all migrations to a fresh Postgres service and runs `supabase/tests/behaviors.sql`
  (answer keys never reach students, points and timeouts, practice plays, leaderboard, question bank privacy).
- CI also runs `npm audit` (high and above), cancels superseded runs, and uses read-only permissions.
- Dependabot (npm weekly, Actions monthly) and a pull request template with the checklist.

## Hygiene pass - `srikar-hygiene-pass`

- Confirmed `main` matches `origin/main`, every local branch is merged, no stray or ignored files tracked,
  no debug code or unused dependencies, `npm audit` clean, and the generated bank migration matches its content.
- Fixed stale text in the README, `.env.example`, and status doc.

## Boat Race - `srikar-boat-race`

- Third game: your boat races three computer boats; every question is a stretch of the course, right
  answers send you ahead, wrong ones barely move you, and you sprint to a finish line with a podium banner.
  Migration `20261028000000_boat_race_template.sql`.
- Cheap to draw by design: all art is generated once into textures, the water is two scrolling tile sprites,
  spray and confetti reuse a 16-image pool, about 35 objects on screen, honors reduced-motion. Idle cost is
  about the same as Fish Catch and lower than Target Shoot.
- Pacing lives in `race.ts` with tests (a perfect game always wins, all-wrong always finishes last).
- `QuestionScene` gained an optional `afterResult` hook; the footer hint is now template-neutral.
- Verified: scene harness at desktop/tablet/phone sizes, win and lose games, and the full app against a mock API
  with Boat Race as the game type (34 checks).

## Shared scene base and Results points - `srikar-scene-base-and-results-points`

- New `QuestionScene` base class holds the answer protocol, timer/timeout, retry, scoring hooks, and
  next/finish flow; Target Shoot and Fish Catch now only describe their visuals (about 250 fewer lines).
- Teacher Results rank each student's best play by points for speed-bonus games (same rule as the
  leaderboard) and show a Points column.
- Verified in headless Chrome: scene harness (both games, timer, speed bonus, shuffle, true/false) and the
  full app against a mock API, including the Results screen.

## Audit fixes and repo hygiene - `srikar-audit-fixes` (75b882f)

- Fixed taps landing in the wrong place after "Play again" or in dev mode (Phaser re-measures after creation).
- Points rounding now matches the database exactly (tests added).
- Shared canvas constants; removed duplicated parsing and average-score code; tightened exports.
- Real README; `engines.node`; context docs updated.
- Verified end to end in headless Chrome against a mock API (teacher and student flows).

## Question bank - `srikar-question-bank` (03c2122)

- `question_bank` table (teacher-read-only) seeded with 588 labelled questions for grades 3-5
  (math, reading, science, social studies; 56 topics). Migrations `20261027000000/1`.
- Content lives in `content/question-bank` with generators for arithmetic; `npm run bank:build`.
- "Add from question bank" picker in the question editor (grade/subject/topic/search, select, copy in).
- Tests for content integrity and picker helpers.

## Speed bonus, timer, sounds, true/false - `srikar-speed-bonus-sounds-truefalse-timer` (414a600)

- Per-game timer (10-60 s) with a shrinking bar; timeouts count as wrong (choice -1).
- Speed bonus points (500-1000), points counter, leaderboard ranks by points for those games.
- Synthesized sound effects with a mute toggle.
- True/false questions in the editor.
- Fish Catch fixes (fish start on screen, spacing). Migration `20261026000000`.

## Games and classroom features - `srikar-features-10-21` (9fb5361)

- Second game: Fish Catch (migration `20261024000000`).
- Shuffle questions/choices, "Practice N missed" (unscored, hidden from teachers), streak badge,
  duplicate game into another class, opt-in class leaderboard (migration `20261025000000`).
- Vitest added; CI runs tests. Fixed mirrored labels on Fish Catch.

## Sprint 1 - `sprint-1-updates` (aa8a415, PR #1, by teammates)

- Server-side grading with per-question results; versioned question-set editor; due dates;
  per-game Results view; `.gitignore` and CI. Migrations `20261021`, `20261022`, `20261023`.

## Skeleton (d3ebe1a, 752a987)

- Vite/React/Phaser/Supabase setup, Google sign-in, role choice, classes with join codes, rosters,
  Target Shoot game, sample question sets. Migration `20261013000000`.
