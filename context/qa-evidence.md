# QA evidence (for the QA/Validation Report, due 11/18)

> Snapshot from 2026-11-05, kept as the report's evidence. Since then (see [changelog.md](changelog.md)): the
> shop (N1) and the class reef and Reef World (N2) are built, the browser smoke test is a required check, and
> the hosted click-through and Chromebook check are still open ([roadmap.md](roadmap.md), Next up).

Maps every user story from the proposal (Requirements, section 4) to the evidence that it is met:
tests, CI runs, measurements, and screenshots. Written 2026-11-05 against `main` at `a2c336b`, plus
the extra checks added in the `q1-qa-evidence` branch. Update it when a story's status changes.

How to read the evidence:

- **DB test**: an assertion in `supabase/tests/behaviors.sql`, quoted by its failure message. CI runs all
  of them on a fresh Postgres 16 (job "Database migrations and behavior tests"); locally
  `DATABASE_URL=... npm run test:db`.
- **Unit test**: a Vitest test (`npm test`; 159 tests in 17 files), quoted as `file › test name`.
- **Smoke test**: `npm run e2e` (`e2e/smoke.mjs`): the real app in headless Chrome against an in-memory
  Supabase. CI job "Browser smoke test".
- **Measured**: a run of a script in `scripts/` or the scratch harnesses described in the changelog.

## Summary

| Priority | Story                                                          | Status                                                |
| -------- | -------------------------------------------------------------- | ----------------------------------------------------- |
| Must     | M1. Google sign-in, right role, only my tools                  | Partly met (D1, D2)                                   |
| Must     | M2. Class with a join code; students join and appear on roster | Met                                                   |
| Must     | M3. Teacher sees completion and per-question accuracy          | Met (D3 at scale)                                     |
| Must     | M4. Student plays an engaging game that runs smoothly          | Met in headless Chrome; Chromebook check pending (D5) |
| Must     | M5. Other students can't see my data                           | Met                                                   |
| Should   | S1. Score or completion milestones                             | Met per assignment (not per student)                  |
| Should   | S2. Edit a question set after it's been played                 | Met                                                   |
| Nice     | N1. Cosmetics bought with coins                                | Coins built; shop not started (R3)                    |
| Nice     | N2. Class reef that grows                                      | Not started (R4, stretch)                             |

Two acceptance criteria in the proposal are still the placeholder "Observable condition 2" (M4 and S1).
Fill them before submitting; suggestions are in those sections.

CI on `main` after the last merge: [run 42071768858](https://github.com/uva-cs4971-f26/orange-09/actions/runs/42071768858)
(both jobs green). Per-PR database runs are listed under [CI runs](#ci-runs).

## Must-have

### M1. Sign in with Google and get the right role

> Google sign-in completes and lands on a teacher or student home screen based on their role. A student
> account cannot access teacher pages such as game making or answer keys, even by direct URL access.

| Criterion                             | Evidence                                                                                                                                                                                                                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lands on the home screen for the role | Smoke test: "student lands on their class page", "teacher lands on the teacher dashboard", "student sees no teacher tools". `App.tsx` routes by `profile.role`.                                                                                                             |
| Role is set once                      | DB test: "a new account picks its role once"; `set_my_role('teacher')` by a student fails with "already set".                                                                                                                                                               |
| Students can't make games or classes  | DB test: a student's insert into `classes` fails on row-level security; `save_question_set` on the teacher's set fails ("not found").                                                                                                                                       |
| Students can't read answer keys       | DB tests: "students must not read question sets (answer keys)", "students must not see the question bank (answer keys)", "answer key leaked to the student" (`get_game_for_play` strips `answerIndex`). Unit test: `questionSet.test.ts › toPlayable drops the answer key`. |
| Even by direct URL                    | The app has no URLs (one page; screens switch on role), so there is no teacher URL to visit. All protection is in the database (above), which is what a crafted request would hit. See D2.                                                                                  |
| Google sign-in itself                 | Not automatable (OAuth). Manual check M1-a below.                                                                                                                                                                                                                           |

~~Open: **D1**, anyone can choose "I'm a teacher" on first sign-in.~~ Fixed in `teacher-invites` (#128): a teacher
needs a one-time invite code; DB tests "no code, no teacher role", "an invite code works once", "an expired code
gets nothing", the wrong-code limit, and a concurrent-use check.

### M2. Class with a join code

> Creating a class generates a unique code. A student with a valid code can join that class and appears on
> the teacher's roster.

| Criterion                   | Evidence                                                                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unique code on create       | DB tests: "join codes are 6 characters with no look-alikes", "two classes got the same code" (two new classes get different codes). `classes.join_code` is `unique` in the schema. |
| Student joins with the code | DB tests: "a student should join with a valid code" (case and spaces ignored), "No class has that code" for a wrong one, "only students" can join.                                 |
| Appears on the roster       | DB test: "the student should appear on the teacher's roster". UI: Students tab in `ClassDetail`.                                                                                   |

### M3. Teacher sees completion and per-question accuracy

> A dashboard lists every student in a class with completion status per assignment.

| Criterion                            | Evidence                                                                                                                                                                                                                                 |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every student, status per assignment | Students tab, "Assignments" table: one row per student, one column per game, Completed / Late / Not started, and "N of M played" per game. Unit tests: `assignments.test.ts` (not started, completed with and without a due date, late). |
| Per-question accuracy                | Results view: "Questions, most missed first" and the student-by-question grid. Unit tests: `results.test.ts`.                                                                                                                            |
| Only the teacher's own classes       | DB test: "a stranger must not see any games"; RLS policies "Teachers read their class plays/answers".                                                                                                                                    |

Open: **D3**, the play list is not paged and silently stops at 1000 plays per class.

### M4. Play an assigned game that runs smoothly

> Games run smoothly on a low-end Chromebook (solid frame rate). Observable condition 2: _placeholder_
> (suggestion: "Every answer gets immediate feedback, and the game shows the score and what to practice at
> the end").

| Criterion         | Evidence                                                                                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Solid frame rate  | Measured, `npm run perf`, 4x CPU throttle, 60 s per game ([perf-baseline.md](perf-baseline.md)). Canvas renderer: all four games 60 fps, worst in-play frame 16.8 ms. Software WebGL (SwiftShader), see table below. Real Chromebook: pending (D5).          |
| Plays to the end  | Smoke test: a student plays Target Shoot to the end screen with the keyboard and returns home.                                                                                                                                                               |
| Engaging feedback | Every answer: squash, particles, pop-up, ✓/✗, combo badge (game-design §4). Unit tests: `juice.test.ts` (tiers, budgets, timing, reduced motion, the guard that every scene uses the kit). Screenshots: [full motion](evidence/a2-feedback-full-motion.jpg). |
| End of level      | End screen with right answers, stars, practice list, coins. Unit tests: `endScreen.test.ts`; smoke test checks "You got 4 of 5 right", 2 stars, coins, practice button. [Screenshot](evidence/a3-end-screen.jpg).                                            |

Frame rate on software WebGL, 4x throttle (avg fps over 60 s; threshold = 95% of the N0 baseline):

| Game         | N0 baseline | A2 (11/05) | Q1 on `main` (11/05)          | Threshold |
| ------------ | ----------- | ---------- | ----------------------------- | --------- |
| Target Shoot | 58.75       | 56.3, 57.1 | 56.9                          | 55.8      |
| Fish Catch   | 59.4        | 59.6       | 59.3                          | 56.4      |
| Boat Race    | 58.75       | 58.6       | 53.6 (busy machine), **58.4** | 55.8      |
| Reef Runner  | 47.35       | 49.1       | 45.3 (busy machine), **49.2** | 45.0      |

The first Q1 pass ran while macOS background services were busy (load average 7); the re-run of the two
affected games on a quiet machine matches A2. Treat single runs as noisy and compare repeats.

### M5. Other students can't see my data

> A query from one student account is denied when trying to access another student's results. A student can
> only see their own results and a class' shared progress.

| Criterion                                  | Evidence                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Another student's results are hidden       | DB tests: "a student must not read another student's plays", "... answers", "every answer a student can read must be their own", "a student must not read another student's profile", "a student must not read another student's ledger", "a student must not read another student's rewards", "a student must see only their own goal status". |
| Results can't be written directly          | DB tests: updates and deletes on `play_sessions`, `play_answers`, `coin_ledger` fail with "permission denied" (DB test sections "Untimed games... students cannot write results directly" and "Stars and coins").                                                                                                                               |
| Strangers see nothing                      | DB tests: "a stranger must not see any games", "... load a game", "... see goal status", "... see any coins".                                                                                                                                                                                                                                   |
| Only own results and class shared progress | Own results: StudentHome shows only the student's plays. Shared progress today is the opt-in leaderboard (off by default; "First L." names; DB test section "Leaderboard: opt-in, short names..."). The class reef (N2) would add more.                                                                                                         |
| Anonymous users                            | DB tests: anon can't read the bank or start a play ("permission denied").                                                                                                                                                                                                                                                                       |

## Should-have

### S1. Score or completion milestones

> A milestone can be created for an assignment and shows as met or not met on a dashboard. Observable
> condition 2: _placeholder_ (suggestion: "Changing a milestone updates who has met it right away").

| Criterion                         | Evidence                                                                                                                                                                                                                                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create a milestone per assignment | Teacher form: Goal = finish the game, or at least 50/70/80/90/100% correct; finish share for games with lives (game-design §9). Component tests: `GameSetupFields.test.tsx` ("sets a percent goal...", "asks how far a Reef Runner play must get..."). [Screenshot](evidence/b3-new-game-form.jpg).   |
| Shows met / not met               | Results view "Goal" column (✓ Met / Not yet) and "N of M students met it". DB tests: "2 of 3 right must meet a 60% goal", "a practice play must never meet a goal", "answering 1 of 3 must not meet a 50% finish share", "teacher goal status is wrong". Unit tests: `gamePresets.test.ts › goalMet`. |
| Changes apply at once             | DB test: "raising the goal to 100% must apply to earlier plays".                                                                                                                                                                                                                                      |
| Students can't change it          | DB test: "a student changed a goal".                                                                                                                                                                                                                                                                  |

Gap: milestones are per assignment for the whole class, not per student (the story says "class/student").

### S2. Edit a question set after it's been played

> Editing a question or answer updates the template. Students who completed the assignment keep their
> original results.

| Criterion                | Evidence                                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The edit is saved        | DB tests: "a played set must be saved as a new version", "the edit should be saved", "games should move to the new version". UI: "Edit questions" on a game (`EditQuestionsForm`). |
| Earlier results are kept | DB tests: "earlier plays must keep their version", "earlier results must not change", "the old version should be archived".                                                        |
| No lost edits            | DB test: saving over an archived version fails with "changed somewhere else".                                                                                                      |

## Nice-to-have

### N1. Cosmetics bought with coins

> At least a small set of cosmetic items can be purchased with coins from completing assignments.

Met (node R3).

| Criterion                          | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A small set of items to buy        | 10 items across the four games at fixed prices (`src/lib/cosmetics.ts`; unit tests `cosmetics.test.ts`, including "matches the prices the database charges"). DB test: "the shop should have 10 items".                                                                                                                                                                                                                  |
| Bought with coins from assignments | Coins: 10 per question right for the first time, 5 per new star (DB tests in "Stars and coins"). DB tests: "buying should cost the item's price", "a purchase is a negative ledger row", "not enough coins" for a student with none, "already have" on a second buy. Concurrency: `supabase/tests/concurrency.sh` (two buys at once: one goes through, the other is refused; removing the lock was caught at -30 coins). |
| Worn in the games                  | DB tests: equip only owned items in their own slot; null for the classic look. Scenes change colors only ([screenshots](evidence/r3-cosmetics.jpg)). Smoke test: buy a 40-coin item with 50 coins, then wear it. Component tests: `ShopDialog.test.tsx` (buy, can't afford, wear, classic, no urgency words).                                                                                                            |
| Teacher control                    | DB tests: rewards on by default, the teacher can turn them off, a student can't, and coins still accrue while off.                                                                                                                                                                                                                                                                                                       |

### N2. Class reef

> Completing an assignment adds visible growth to a class' reef.

Not started (node R4, stretch, after R3). Rule specified in game-design §11.

## Cross-cutting checks

| Check                         | Result                                                                                                                                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keyboard-only play, per game  | All four games, measured on `main`: a key skips "Ready?" (choices unlock 0.63 s later), keys 1 and 2 answer, 9 is ignored. Reef Runner steers with ←/→ and answers early with ↑. Smoke test plays a whole game with keys. |
| Reduced motion                | No shake, flashes, particles, squash, or ambient motion; pop-ups hold still; end-screen stars appear at once. [Screenshots](evidence/a2-feedback-reduced-motion.jpg). Unit tests: `juice.test.ts › reduced motion`.       |
| Exit in one tap               | The player bar's Exit button is always visible, during play and on the end screen (smoke test uses it).                                                                                                                   |
| No manipulative patterns      | No random rewards, streak resets, timers outside a question's own, notifications, or shop prompts (game-design §13). Coins can't be farmed (DB tests: replay pays 0, practice pays 0).                                    |
| Authoring time (10 questions) | Dry run: 19 actions (form saved with the chosen preset and goal). Estimated 1.5-2 min (keystroke model), not yet measured with a teacher; script in [authoring-script.md](authoring-script.md).                           |
| Server-side grading           | Students never receive answers; points, stars, coins, and goals are computed in SQL functions (DB tests above).                                                                                                           |

## Open defects (triaged)

| ID  | Severity | Area             | Defect                                                                                                         | Repro                                                                                     | Suggested owner / fix                                                                                                                                                                                  |
| --- | -------- | ---------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | High     | Roles (M1)       | Any new account can choose the teacher role, then read the question bank's answer keys.                        | Sign in with a new Google account, choose "I'm a teacher", open New game → question bank. | Fixed in `teacher-invites` (2026-12-10): invite codes from existing teachers. [#128](https://github.com/uva-cs4971-f26/orange-09/issues/128)                                                           |
| D2  | Medium   | Navigation (M1)  | No URLs: back leaves the app, refresh loses your place, nothing to share or bookmark.                          | Open a class, press browser Back.                                                         | Frontend: add a router (P3). Keep RLS as the real protection.                                                                                                                                          |
| D3  | Medium   | Dashboard (M3)   | `listPlaySessions()` has no paging; past 1000 plays the oldest are dropped without error.                      | Class with more than 1000 finished plays (e.g. 25 students x 10 games x 4 plays).         | Frontend/DB: page it, or aggregate per student and game in an RPC (P1).                                                                                                                                |
| D4  | Medium   | Whole app        | Not yet exercised end to end against the hosted Supabase project; browser checks used mocks.                   | Run the manual checklist below.                                                           | Team: one pass before 11/18. [#127](https://github.com/uva-cs4971-f26/orange-09/issues/127)                                                                                                            |
| D5  | Medium   | Performance (M4) | Frame rate measured on an M2 Max with 4x throttling only. Reef Runner averages about 49 fps on software WebGL. | `npm run perf -- reef-runner` with `RENDERER=swiftshader`.                                | Team: run `npm run perf` on a school Chromebook; if Reef Runner is below 55 there, cache the lane strips and lower its particle counts. [#129](https://github.com/uva-cs4971-f26/orange-09/issues/129) |
| D6  | Low      | Grading          | Timer and speed bonus trust the browser's elapsed time.                                                        | Edit `elapsedMs` in the `answer` event.                                                   | DB: server-side question start times (backlog #51).                                                                                                                                                    |
| D7  | Low      | Classes (M2)     | A join-code collision (about 1 in 887 million) shows an error instead of retrying.                             | Not reproducible in practice.                                                             | DB: retry on unique violation.                                                                                                                                                                         |
| D8  | Low      | Sign-in (M1)     | Google-only sign-in; many grade 3-5 students have no Google account.                                           | Student without a Google account.                                                         | Open decision: nickname join (#28). [#131](https://github.com/uva-cs4971-f26/orange-09/issues/131)                                                                                                     |
| D9  | Low      | Teacher form     | The question-bank picker stays open after adding questions (one extra click).                                  | Add questions from the bank.                                                              | Fixed 2026-12-10 (`bank-picker-close`): the picker closes after Add; `QuestionBankPicker.test.tsx`.                                                                                                    |
| D10 | Low      | Build            | Main JS chunk is 504 kB (Vite warns above 500 kB); Phaser is already a separate lazy chunk.                    | `npm run build`.                                                                          | Frontend: split Supabase or the teacher screens.                                                                                                                                                       |
| D11 | Info     | Proposal         | Two acceptance criteria are still "Observable condition 2".                                                    | Proposal section 4.                                                                       | Team: fill them (suggestions above).                                                                                                                                                                   |

## Manual checklist (hosted project, before 11/18)

Run with two Google accounts (a teacher and a student) on the deployed or local app pointed at the hosted
project. Record pass/fail and the date here.

| ID   | Step                                                                                                                        | Expected                                                                              |
| ---- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| M1-a | Sign in with Google as each account; choose the role on first sign-in.                                                      | Teacher lands on the dashboard; student lands on their home.                          |
| M2-a | Teacher creates a class; student joins with the code (try lowercase).                                                       | Code is 6 characters; student appears on the roster.                                  |
| B3-a | Teacher creates a 10-question game from the bank; time it with the task card in [authoring-script.md](authoring-script.md). | Under 5 minutes; summary sentence matches the choices.                                |
| M4-a | Student plays it with the keyboard only, then with a mouse.                                                                 | Ready?, feedback, end screen with stars and coins; Exit works at any point.           |
| S1-a | Teacher sets an 80% goal; student plays once below and once above it.                                                       | Results shows Not yet, then ✓ Met.                                                    |
| S2-a | Teacher fixes a typo in a played question.                                                                                  | The game shows the fix; the student's earlier score is unchanged in Results.          |
| M5-a | Second student account in the same class.                                                                                   | Can't see the first student's scores anywhere (except the leaderboard, if turned on). |
| RM-a | Turn on Reduce motion (macOS/ChromeOS settings) and play a game.                                                            | No shake, particles, or drifting bubbles.                                             |
| C-a  | Run `select my_coin_balance();` as the student in the SQL editor after a play (or check the end screen).                    | Matches the coins shown on the end screen.                                            |

## CI runs

Database job per merged PR (both jobs passed on each):
[#13](https://github.com/uva-cs4971-f26/orange-09/actions/runs/41945191740/job/126975541745) perf baseline,
[#14](https://github.com/uva-cs4971-f26/orange-09/actions/runs/41945366018/job/126976133858) design spec,
[#15](https://github.com/uva-cs4971-f26/orange-09/actions/runs/41945536284/job/126976682560) stars,
[#16](https://github.com/uva-cs4971-f26/orange-09/actions/runs/41945698192/job/126977215098) presets and goals,
[#17](https://github.com/uva-cs4971-f26/orange-09/actions/runs/41945849837/job/126977723468) juice kit,
[#19](https://github.com/uva-cs4971-f26/orange-09/actions/runs/42063512580/job/127371248338) goals in the database,
[#20](https://github.com/uva-cs4971-f26/orange-09/actions/runs/42063192688/job/127370131664) juice in the scenes,
[#21](https://github.com/uva-cs4971-f26/orange-09/actions/runs/42067812359/job/127386792486) coins ledger,
[#22](https://github.com/uva-cs4971-f26/orange-09/actions/runs/42067351689/job/127385061271) teacher form,
[#24](https://github.com/uva-cs4971-f26/orange-09/actions/runs/42071554188/job/127400537933) end screen.

## Bug sweep, 2026-12-11 (`bug-sweep`)

Playwright (`playwright-core` with Chrome) against demo mode, on a production build of `main` plus these fixes:

- **Every button** on 9 screens (teacher home, class, students, insights, results; student home, progress, reef
  shop, study), each on a fresh page, then every button that appeared, at 1280 and 375 px wide: page errors,
  console errors, sideways overflow, unlabelled controls. After the fixes: none.
- **Every game** (10 templates) played to the end screen with the keyboard and with every question timing out,
  and tapped on an 844 x 390 phone: every one ended with the right score and no errors.
- URL edge cases (closed, missing and cut-off links, the wrong role's URLs, back/forward during a game), both
  tours at phone width, keyboard focus, and a read of the grading, coin and play-limit SQL.

| #   | Severity | What users hit                                                                                                | Status                                                              |
| --- | -------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| B1  | High     | Read aloud (a per-student support) said nothing in every arcade game, only in the Quiz                        | Fixed (`GameStage` passes `onQuestionShown`), smoke test            |
| B2  | High     | A closed / not-open / no-tries game opened from a link or the back button; every answer then failed           | Fixed (`useGameLauncher` checks `playLock()`), smoke test           |
| B3  | Medium   | A cut-off `/play/...` or `/reef/...` link crashed the student app ("Something went wrong")                    | Fixed (`match()`), `router.test.ts`                                 |
| B4  | Medium   | Gradebook CSV: a student-chosen name like `=HYPERLINK(...)` ran as a formula in Excel or Sheets               | Fixed (`csv.ts`), test                                              |
| B5  | Medium   | New game, Cancel lost typed questions without asking; no warning on refresh or closing the tab                | Fixed (confirm + `useLeaveWarning`)                                 |
| B6  | Medium   | Class code box: a space or dash used one of the 6 characters, so the code couldn't be finished                | Fixed (only letters and digits are kept)                            |
| B7  | Low      | Game overlay: Tab reached the hidden page behind it; focus fell to the page on Exit                           | Fixed (outside `#root`, root inert), smoke test                     |
| B8  | Low      | Phone held sideways: the game was 320 px wide on an 844 x 390 phone                                           | Fixed (376 px; fills the space between bar and footer)              |
| B9  | Low      | CSV download URL revoked at once; Safari can fail the download                                                | Fixed (revoked after 1 s)                                           |
| B11 | High     | 226 bank questions (11 of 20 SOL practice tests) failed "Keep the skill under 40 characters" when added       | Fixed (limit 80, the bank's), `bank.test.mjs` checks all presets    |
| B12 | Medium   | Capitalization questions ("Richmond" / "richmond") failed "Two choices are the same", bank or teacher-written | Fixed (choices compare exactly), tests                              |
| B10 | Low      | A `/play` link to a game that isn't the student's shows home but leaves the URL                               | Open: redirecting safely needs `useAsync` to say when data is stale |

Checked and fine: coin purchases are serialised per student; `submit_answer` timing and slow-mo; the Structure
refactors' Quiz split; due and goal dates; results tables on a phone (they scroll in their cards); the teacher
tour on a phone starts after about 3 s (two of its steps are in the folded menu).

## UI audit, 2026-12-06 (Chromebook 1366×768 and phone 390×844)

Nine screens at both sizes against the smoke test's mock: landing, the teacher's class page (games, students,
insights), New game, student home, My progress, and a Quiz. Screenshots in
[evidence/ui-audit-2026-12-06](evidence/ui-audit-2026-12-06/).

- Fixed: on a phone the student header (logo, Home, My progress, Reading, Sign out) was 440 px wide, so the page
  scrolled sideways, Sign out was cut off, and the game overlay left a strip of the page showing. The page links now
  wrap to a second row under 860 px.
- Fine as is: the roster and assignment tables scroll inside their cards on a phone; the game picker is two
  columns of narrow cards; Chromebook layouts have no overflow or clipping.
