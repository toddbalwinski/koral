# Game design: feel, rewards, and teacher options

The spec for making the four games feel good to play, adding a healthy reward layer, and giving teachers a
small set of options. Written 2026-11-04 (node N1). Every later change in this work cites the section it
implements ("game-design §5"). Change a number here first, with a reason, then in code.

Players are 8-11 years old. We keep what makes mobile games compelling (tight loops, instant feedback,
visible progress) and leave out what makes them manipulative (§13).

## Contents

1. [Principles](#1-principles)
2. [Definitions](#2-definitions)
3. [Session shape and pacing](#3-session-shape-and-pacing)
4. [Juice catalogue](#4-juice-catalogue)
5. [Stars](#5-stars)
6. [Coins](#6-coins)
7. [End-of-level screen](#7-end-of-level-screen)
8. [Difficulty presets](#8-difficulty-presets)
9. [Goals](#9-goals)
10. [Teacher form and summary sentence](#10-teacher-form-and-summary-sentence)
11. [Class reef](#11-class-reef)
12. [Cosmetics](#12-cosmetics)
13. [Do not build](#13-do-not-build)
14. [Constraints, budgets, and open items](#14-constraints-budgets-and-open-items)

## 1. Principles

1. **Short, complete sessions.** One assignment is one 2-5 minute session with a clear start, middle, and
   end, and progress visible the whole time. The first question is always readable without rushing (§3).
2. **Every answer gets feedback right away**, layered (motion, particles, sound, a score pop-up) and
   scaled to the moment. Feedback reinforces right vs wrong and never hides the next question (§4).
3. **Reward mastery, not activity.** Stars and "new best" are informational. Coins pay only for
   _improvement in correct answers_: never for time played, games finished, or replays (§6). Children's
   intrinsic motivation is hurt more than adults' by expected, task-contingent rewards (Deci, Koestner &
   Ryan 1999), so the end screen leads with what the student learned and coins come last (§7).
4. **The answer is the move.** No mechanic lets a student progress without answering.
5. **Cooperate, don't compare.** A class reef grows from everyone's stars (§11). The opt-in leaderboard
   stays as it is (off by default) and is not extended.
6. **Forgive.** Lives, "practice what you missed", and no cross-day streaks that reset. Nothing ever shrinks.
7. **The server is the authority** for stars, coins, goals, and the reef. The client only mirrors the
   formulas for previews (like `scoring.ts` mirrors `submit_answer()`).

## 2. Definitions

Used by every rule below. All of them are computed on the server from stored rows.

| Term         | Meaning                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| play         | One `play_sessions` row that has `completed_at`. **Practice plays never count** for stars, coins, goals, or the reef. |
| `N`          | Questions in the play's content version (`jsonb_array_length(question_set -> 'questions')`).                          |
| `correct`    | Right answers in the play, all rounds (`play_sessions.score`).                                                        |
| `answered`   | Graded answers in the play, all rounds (rows in `play_answers`), timeouts included.                                   |
| percent      | Normal games: `correct / N`. Unanswered questions (out of lives) count as wrong, as in `finish_play`.                 |
| streak       | Right answers in a row in this play (client-side, for visuals only). A wrong answer or timeout resets it.             |
| endless game | Reef Runner with `endless` on: rounds repeat until lives run out, so percent can never reach 100%.                    |

## 3. Session shape and pacing

- **Start: "Ready?" breather on the first question in every game.** Reef Runner already has one. Target
  Shoot, Fish Catch, and Boat Race add the same beat: the prompt and choices are shown but locked under a
  "Ready?" banner for the reading time, then "Go!" for 600 ms, then the choices unlock and the timer (if any)
  starts. Any tap or key during "Ready?" skips straight to "Go!" without answering, so fast readers aren't
  held back.
- **Reading time** (moved from Reef Runner into a shared tested helper):
  `readingMs = min(1800 + 12 * characters in prompt and choices, 4500)`.
- **Middle:** the HUD always shows "Question k of N" (or "Gate k" in endless) and the score. A combo badge
  appears from streak tier 1 (§4.2).
- **End:** "Level complete!" (or "Out of lives!") in the scene, then the end screen (§7).
- **Between questions** (unchanged): the next prompt appears 800 ms after a right answer and 1500 ms after a
  wrong one. Every effect must finish before then (§4.4).
- **Exit:** the player bar's **Exit** button is always visible and leaves in one tap from any screen,
  including "Ready?" and the end screen. No "are you sure?" dialog.
- **Keyboard:** every game is playable without a pointer. Reef Runner already is. Target Shoot, Fish Catch,
  and Boat Race add keys **1-4** to choose (each choice shows its number badge, like Reef Runner's lanes),
  and any key skips "Ready?". Focus stays on the canvas while the game is open.

### 3.1 Big questions and the shield

- **Big question:** every fifth answer in a play (5th, 10th, ...; timeouts count) is worth double: its base and
  speed points are doubled, then Reef Runner's streak bonus is added. Arcade games say "Big question! Double
  points" while it is asked; Quiz labels it next to "Question k of N". Stars and coins are unchanged (they
  count right answers, not points).
- **Shield (Reef Runner with lives):** 5, 10, ... right answers in a row earn a shield, one at a time. It absorbs
  the next wrong answer, so that answer costs no life (it still scores 0 and resets the streak). The game shows
  "Shield!" when it is earned and "Your shield saved a life!" when it is used.
- **Slow-mo (timed games, not Reef Runner):** 3, 6, ... right answers in a row give the next question 1.5x the time
  limit (the speed-bonus window stretches with it). The game says "Slow-mo! More time for the next question." and
  the slowed question says so too. A timeout or wrong answer breaks the run.
- All three are decided in `submit_answer()` (`play_answers.big`/`shielded`, `play_sessions.shield`) and mirrored by
  `answerPoints({ big })`, `isBigQuestion()` and `previewRound()`. Neither is random (§13).

### 3.2 Per-game twists

Each arcade game plays a little differently. All of it is visual: points, timeouts and stars stay with the
server. The rules live in `src/games/shared/twists.ts` (Boat Race's in `race.ts`), with tests. With reduced
motion, the moving twists are off. A round of 6 or more questions splits into thirds (`stageOf()`); the first
question of stages 2 and 3 says "Stage 2 of 3" / "Stage 3 of 3" in the notice (a Big question's notice wins).
Endless games have no stages.

- **Fish Catch:** the fish swim faster with the streak (up to 40% faster at 4 in a row), and a wrong tap
  makes the rest of the school dart away for a moment.
- **Target Shoot:** the targets keep still in the first third, then sway sideways (24 px, then 48 px), and the
  gallery's ducks glide 1.2x and 1.4x faster.
- **Bubble Pop:** the bubbles drift faster each third (1x, 1.25x, 1.5x).
- **Boat Race:** the rivals keep the race close with a rubber band (a rival well ahead eases off up to 5%,
  one well behind pushes up to 30%); see "Game outcomes beyond the score" below.

**Game outcomes beyond the score.** The rebuilt games (Reef Defense first, then Boat Race and Target Shoot) have
real play between questions: building, steering, aiming. That skill only decides the game's own ending (the reef's
health, a race place, a boss beaten), shown in the scene; points, stars and coins still come from answers alone,
so nobody earns by skill instead of learning (decided 2026-12-07). Their rules live in each game's own module
(`reef-defense/defense.ts`), with tests.

- **Reef Defense** (plays like the tower defense games kids know, in our own sea world, with Kenney CC0 art): fish
  swim a sandy trail to the reef in waves that start on an 8 s countdown or early with the wave button. A right
  answer pays 3 pearls (6 for a Big question). Tap a pad to build one of four towers (dart: fast; cannon: splash;
  bubble net: slows; rocket: long range, ignores armour), tap a tower to upgrade it to level 3 or sell it for half.
  Fish kinds arrive over the waves: fast pink ones, red ones that split in two, armoured eels, and a pufferfish
  boss every fifth wave. Until a player taps a pad, pearls build darts and upgrades by themselves (keyboard play).
  Reduced motion keeps the swimming (it is the game) but drops shots, rings, pops and the pearl's flight.
- **Reef Runner** (plays like the lane runners kids know): after a gate's reading time, pearls to collect and
  eels or pufferfish to dodge come out from under the gate and down the lanes, until the gate is 90 px from the
  turtle. A pearl adds one to the run's count, a hazard knocks one loose (never below 0); the finish line says how
  many were collected. Rules in `reef-runner/pickups.ts`, art from the Kenney Fish Pack. Reduced motion keeps
  them moving (they are the game) but drops the pop and the turtle's blink.
- **Boat Race** (plays like the top-down racers kids know, with Kenney Pirate Pack ships): four ships sail laps
  of a loop round an island from the first question's "Go". A right answer fills the sails (2x speed for 3 s,
  5 s for a Big question). Four marks a lap put a wind gust on one racing line and a rock on the other; switch
  lines with Space, ↑/↓ or a tap on the sea (gust 1.5x for 1 s, rock 0.6x for 0.9 s). Rivals sail steady paces
  (0.98, 1.07, 1.15 of cruise) and mostly take the gusts. The HUD pill shows the lap and place; the finish says
  the place and laps sailed. Tested in `race.ts`: a perfect, well-steered game wins and a poor one comes last.
  The player's ship is built from parts so the sail cosmetics paint their stripes and the hull cosmetic tints.
- **Target Shoot** (plays like a carnival shooting gallery, with Kenney Shooting Gallery art): answer targets
  stand on sticks behind the grass row; while a question is open a duck sets off along the water every 1.5 s.
  Tapping a duck knocks it over for the game's own duck count (every fifth is a bullseye duck worth 2); the
  finish says how many were hit. Ducks are pointer-only extras; keys 1-4 still answer. Rules in
  `target-shoot/gallery.ts`. Reduced motion keeps the ducks gliding (they are the game) but drops their wobble
  and the knock-over.

Not built: a bullseye zone (games don't know the right answer until it's graded), a ghost of your best run
(needs the best run's answers), and the right bubble escaping (same reason as the bullseye).

## 4. Juice catalogue

Implemented by `src/games/shared/juice.ts` (node A1): `comboTier(streak)` and
`effectPlan(event, tier, reducedMotion)` return plain data; thin Phaser helpers run a plan with pooled
images and textures generated once. Scenes never call camera shake, flashes, or particles directly: they
ask for a plan and run it.

### 4.1 Combo tiers

| Streak | Tier | Badge text   |
| ------ | ---- | ------------ |
| 0-2    | 0    | (none)       |
| 3-4    | 1    | "3 in a row" |
| 5-7    | 2    | "5 in a row" |
| 8+     | 3    | "8 in a row" |

Tiers are visual only. Reef Runner keeps its server-side streak bonus (+500 per step, max +2000) and no
other game gains one; the only other point change is the Big question (§3.1).

### 4.2 Events

Times in ms. "Pop-up" is the floating score text (`floatText`). Particles come from one pool per scene.

| Event           | Effects (full motion)                                                                                                                                                     | Particles     | Shake                                                              | Hit-pause | Total ≤ |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------ | --------- | ------- |
| correct, tier 0 | Hit-pause, then squash the chosen object (scale 1.25 x / 0.8 y, 90 ms) and stretch back (elastic, 180 ms); green ✓ badge; pop-up rises 50 px over 600 ms; `correct` sound | 10 (burst)    | none                                                               | 60        | 700     |
| correct, tier 1 | As tier 0, pop-up 15% larger, combo badge appears with a scale punch (1 → 1.4 → 1, 250 ms)                                                                                | 14            | none                                                               | 70        | 700     |
| correct, tier 2 | As tier 1, badge glows, burst in two colours                                                                                                                              | 18            | none                                                               | 80        | 700     |
| correct, tier 3 | As tier 2, a ring burst around the object                                                                                                                                 | 24            | light: 0.004, 150 ms, only on the answer that first reaches tier 3 | 90        | 700     |
| wrong           | Chosen object tints red with a ✗ badge and wobbles sideways (±8 px, 4 swings, 250 ms); `wrong` sound; combo badge shrinks away (200 ms)                                   | 0             | none                                                               | 0         | 1400    |
| reveal correct  | After a wrong answer or timeout, when answers are revealed: the right choice gets a green outline and ✓ that pulses twice (2 × 300 ms)                                    | 0             | none                                                               | 0         | 1400    |
| timeout         | "Time's up!" notice pops in (Back ease, 200 ms); `timeup` sound; then reveal correct                                                                                      | 0             | none                                                               | 0         | 1400    |
| level complete  | Scene title ("Level complete!") drops in (Back ease, 450 ms); confetti from the bottom; `finish` sound                                                                    | 24 (confetti) | light: 0.005, 200 ms, only when the play earns 3 stars             | 0         | 1500    |
| new best        | On the end screen (React, §7): "New best!" banner slides in 400 ms after the last star; small sparkle                                                                     | CSS only      | none                                                               | 0         | 800     |

Rules:

- **Wrong answers are never punished with spectacle.** No shake, no particles, no harsh flash. The ✗ and
  the reveal teach; the effect stays small.
- **Shake only on big moments** (first reach of tier 3, a 3-star finish), never on a wrong answer, and at
  most 0.005 intensity.
- **Feedback is never colour-only**: every right/wrong state also shows ✓ or ✗.
- **Particle budget**: no single event spawns more than 24, and no scene's pool holds more than 32 images.

### 4.3 Reduced motion (`prefers-reduced-motion: reduce`)

One shared `reducedMotion()` helper (moved out of BoatRaceScene). When it is on:

- no camera shake and no flashes, ever;
- no particles; the ✓ / ✗ badge fades in instead;
- squash/stretch and wobble are replaced by the colour change and badge alone;
- every tween is capped at 150 ms, and pop-ups fade in place instead of rising;
- hit-pause stays (a pause is not motion);
- ambient loops (bubbles, clouds, bobbing) stop, as Boat Race already does;
- the end screen's stars appear at once instead of one at a time.

### 4.4 Readability

- An event's effects finish before the next prompt appears: ≤ 700 ms after a right answer (next at 800 ms),
  ≤ 1400 ms after a wrong one (next at 1500 ms).
- Effects are drawn below the prompt box's depth and never placed over it. The combo badge sits in the HUD.

## 5. Stars

Implemented by `src/lib/stars.ts` (R1) and mirrored in SQL (`finish_play`, R2), which stores
`play_sessions.stars`. A student's stars for a game are their **best non-practice play**.

### 5.1 Normal games

| Stars | Percent correct (`correct / N`) |
| ----- | ------------------------------- |
| 0     | below 50%                       |
| 1     | 50% or more                     |
| 2     | 80% or more                     |
| 3     | 100%                            |

Exactly at a threshold counts. Compare as integers (`correct * 100 >= threshold * N`) so client and SQL agree.
`N = 0` cannot happen (`start_play` refuses empty sets); `starsFor` returns 0 for it anyway.

### 5.2 Endless games (decision B)

Percent can't reach 100% in endless mode, so endless uses its own rule based on right answers. The teacher
sets a **3-star target in rounds** (`game_instances.endless_star_rounds`, 1-5, **default 2**):

| Stars | Right answers (`correct`)      | Example, N = 10, rounds = 2 |
| ----- | ------------------------------ | --------------------------- |
| 1     | at least `ceil(target / 4)`    | 5                           |
| 2     | at least `ceil(target / 2)`    | 10                          |
| 3     | at least `target = rounds * N` | 20                          |

Changing the target later doesn't change stars already earned (§6 never takes coins back).

The current Target Shoot end panel (which gives 1 star even at 0%) is replaced by this rule (A3).

## 6. Coins

Computed and stored only on the server, inside `finish_play()` (R2). `src/lib/coins.ts` mirrors the formula
for previews and tests.

### 6.1 Rule

Per student, per game (`game_instances.id`):

- **10 coins for each question the student gets right for the first time** across all their
  non-practice plays of that game. "Question" means question id; endless rounds of the same question count
  once.
- **5 coins for each star level reached for the first time** (levels 1, 2, 3). Jumping from 0 to 3 stars in
  one play pays all three levels: 15 (decision A).
- **Practice plays and teacher previews earn nothing.** Abandoned plays (never finished) earn nothing; their
  answers can still earn later in a finished play.
- So a game is worth at most `10 * N + 15` coins per student, ever. A 10-question game tops out at 115.

### 6.2 Ledger

`coin_ledger(id, student_id, game_id, session_id, amount, reason, question_id, star_level, created_at)` with
`reason` an enum: `first_correct`, `star_milestone` (R3 adds `purchase` in its own migration).
Uniqueness makes "pay once" structural, so a second `finish_play` call or a race can't pay twice:

- unique `(student_id, game_id, question_id)` where `reason = 'first_correct'`;
- unique `(student_id, game_id, star_level)` where `reason = 'star_milestone'`.

`finish_play` inserts with `on conflict do nothing`, and returns `coins_awarded` (the sum it inserted this
call) and `previous_best_stars`. Balance = sum of a student's `amount`. RLS: students read their own rows,
teachers read their students' rows, nobody inserts, updates, or deletes directly.

(The node R2 brief listed the ledger without `question_id` and `star_level`; they are added here so the
uniqueness rules can be enforced by the database.)

### 6.3 Worked examples (10-question game)

| Play                                                  | Right | Stars | New right questions | New star levels | Coins     |
| ----------------------------------------------------- | ----- | ----- | ------------------- | --------------- | --------- |
| 1st play                                              | 7     | 1     | 7                   | 1               | 75        |
| Replay, same 7 right                                  | 7     | 1     | 0                   | none            | 0         |
| Practice the 3 missed, all right                      | 3/3   | (n/a) | (practice)          | (practice)      | 0         |
| Replay, fixes 2 of the missed                         | 9     | 2     | 2                   | 2               | 25        |
| Replay, perfect                                       | 10    | 3     | 1                   | 3               | 15        |
| Replay, perfect again                                 | 10    | 3     | 0                   | none            | 0         |
| **Total**                                             |       |       |                     |                 | 115       |
| Another student: perfect first play                   | 10    | 3     | 10                  | 1, 2, 3         | 115       |
| Endless (rounds = 2): 14 right, 9 different questions | 14    | 2     | 9                   | 1, 2            | 100       |
| `finish_play` called twice for one play               |       |       |                     |                 | paid once |

Accepted edge cases (decision D): editing a question gives it a new id, so it can pay again; duplicating a
game into another class makes a new game. Both are teacher actions, not student grinding.

When a class turns rewards off (§12), coins still accrue silently; the shop and coin counts are hidden.

## 7. End-of-level screen

Built in React (node A3) from a pure `endScreenModel(result, previousBest, coinsAwarded)`, because only
React has the server's `finish_play` response. The scene keeps its short "Level complete!" moment (§4.2)
and stops drawing its own score panel. Order, top to bottom:

1. **What you learned:** "You got 8 of 10 right" (endless: "You got 14 right before your lives ran out").
2. **Stars**, appearing one at a time (250 ms each, 150 ms apart; all at once with reduced motion).
3. **"New best!"** when the stars or the right-answer count beat the student's previous best play.
4. **Questions to practise**: up to 5 missed prompts, then "and 3 more".
5. **Coins earned this play**, from the server, with the reason: "+25 coins for 2 new right answers and a
   new star". Nothing is shown when it's 0 (no "you could have earned").
6. **Buttons**: "Practice N missed" is the main button whenever anything was missed; then "Play again"; then
   **Done**, which returns to the class page. No shop link, no upsell.

Practice plays show "Practice done! You got 3 of 3" and the buttons only (no stars, no coins). Previews say
"Preview: nothing is saved" and show stars computed locally, no coins.

## 8. Difficulty presets

Implemented by `src/lib/gamePresets.ts` (B1). A preset sets only the knobs below; everything else
(shuffle, reveal answers, endless) is unchanged. Timers don't exist in Reef Runner and lives exist only
there (`settingsForTemplate`), so each preset sets the knobs its template has.

| Preset                 | Target Shoot, Fish Catch, Boat Race | Reef Runner             | One-line description                               |
| ---------------------- | ----------------------------------- | ----------------------- | -------------------------------------------------- |
| Relaxed                | no timer, no speed bonus            | 3 lives, no speed bonus | "No rush: take as long as you need."               |
| **Standard** (default) | 30 s per question, no speed bonus   | 2 lives, no speed bonus | "A steady pace with time to think."                |
| Challenge              | 15 s per question, speed bonus on   | 1 life, speed bonus on  | "Quick thinking: faster answers earn more points." |

- **Decision E:** Standard is the default, so new games get a 30 s timer (today's default is no timer).
- `detectPreset(settings, template)` returns the preset whose knobs match exactly, otherwise `custom`.
  Editing any knob under "More options" shows **Custom**. Existing games load as whatever they match
  (a 20 s timer shows Custom).
- Switching template keeps the preset: a Standard Target Shoot game switched to Reef Runner becomes a
  Standard Reef Runner game.

## 9. Goals

Implemented by `goalMet()` in `gamePresets.ts` (B1) and on the server (B2). Shown as met / not yet on the
teacher's Results view, and as a plain note on the student's game card ("Goal: 80% correct · Met ✓").

| Goal                                              | Stored              | Met when (any non-practice play)                                              |
| ------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------- |
| **Finish the game** (default)                     | `goal_percent` null | `answered >= ceil(finish_percent * N / 100)`                                  |
| Get at least P% correct (P = 50, 70, 80, 90, 100) | `goal_percent = P`  | normal: `correct * 100 >= P * N`; endless: the same, so P% of N right answers |

**Decision C, finishing with lives:** running out of lives counts as finishing if the student got far enough.
The teacher sets how far (`game_instances.goal_finish_percent`: 25, 50, 75, or 100; **default 50**, shown
only when lives are on). Without lives every completed play answers all N, so "Finish" just means
"completed a play". In endless games it means getting through that share of one round.

- "Any play" rather than "best play": a play ranked best by points (speed bonus, Reef Runner) can have a
  lower percent, and a goal should not be missed because of how plays are ranked. Equivalent to the best
  play by the goal's own measure.
- Goals are computed when read (an RPC per game), never stored, so a teacher who changes the goal sees
  results for the new goal at once.
- Exactly at the threshold counts as met.

## 10. Teacher form and summary sentence

New and Edit game forms (B3), by progressive disclosure. Target: a 10-question set from the bank turned into
an assigned game in under 5 minutes.

**Main section:** question set, game (each template's icon, one-line description, and "Works with:
multiple choice, true/false"), due date, difficulty preset (three large buttons with the descriptions from
§8), and goal (§9; the finish share appears only when lives are on).

**"More options"** (collapsed by default, keeps its values when collapsed): game name, shuffle questions,
shuffle choices, show the right answer after a wrong one, time per question / lives, speed bonus, endless,
and the endless 3-star target (only when endless is on).

**Summary sentence** under the form, from `settingsSummary(settings, goal, dueAt, template)`:

| Settings                                      | Sentence                                                                                                                                           |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Standard, finish, due Friday (within a week)  | Students get 30 seconds per question, and they meet the goal by finishing the game by Friday.                                                      |
| Challenge, 80%, due Nov 20                    | Students get 15 seconds per question, faster answers earn more points, and they need 80% correct to meet the goal by Nov 20.                       |
| Relaxed, finish, no due date                  | There's no timer, and students meet the goal by finishing the game.                                                                                |
| Reef Runner Standard, finish (50%)            | Students have 2 lives, and they meet the goal by getting through at least half the questions.                                                      |
| Reef Runner endless, 1 life, speed bonus, 70% | Students have 1 life, faster answers earn more points, the questions repeat until their lives run out, and they need 70% correct to meet the goal. |

Dates: "today", "tomorrow", the weekday name when the due date is 2-6 days away, otherwise "Nov 20".

**Class-level switches** (ClassDetail, next to the leaderboard toggle): **Rewards** (coins and the shop,
default on) and **Class reef** (default on). Not per game.

## 11. Class reef

**Changed by `reef-world-data` (Reef World):** the reef is now an explorable world; the full design is in
[reef-world-design.md](reef-world-design.md). What still holds from below: class stars unlock things at the same
12 thresholds, coins are the students' own, the server is the authority, and the world cooperates rather than
compares (no rankings; names are first names, and the teacher can hide them). New rules: buildings go on plots of
their size; 8 things per student and 5 per enrolled student per class (40-200); one free starter building per
student per class; levels 1-3 add detail and glow; nothing moves for reduced-motion players; no camera shake or
particle emitters in the world (pooled sprites only).

**Changed by `reef-shop`:** stars now unlock items in a reef shop and students spend their own coins to
place them (see the changelog entry and `20261111000008_reef_shop.sql`). Below is the original star-only design;
the thresholds and "never shrinks" rule still hold for unlocks.

Built in `class-reef` (migration `20261111000000_class_reef.sql`, `src/lib/reef.ts`, `ClassReef`).

Stretch node R4. A shared picture on the class page that grows from everyone's stars, drawn with static
SVG/CSS (no Phaser).

- **Reef stars** = sum over current class members and the class's games of each student's best stars on
  that game (0-3, non-practice plays only).
- **Average** = reef stars / max(students in class, 1), so small and large classes grow at the same pace.
- Items unlock when the average reaches each threshold: 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15.
  (With about one game a week at about 2.5 stars each, a class has 4 items after a week and all 12 after
  about six.)
- **Nothing ever shrinks**: the class stores the highest number of items it has unlocked
  (`classes.reef_unlocked`, only ever raised by `finish_play`), so a student leaving or joining never takes
  anything away.
- Items, in order: seagrass, brain coral, clownfish, starfish, staghorn coral, blue tang, kelp, sea fan,
  seahorse, school of minnows, octopus, sea turtle.
- Teachers can show it full screen (for a projector).
- Students see the reef and the next item's silhouette, never a per-student breakdown. Students in other
  classes see nothing.

## 12. Cosmetics

Node R3. A static catalogue in `src/lib/cosmetics.ts`. Fixed, visible prices; no rarity, no random items,
no rotating or limited stock. One item equipped per slot; each slot has a free default. Scenes only swap
textures or tints, read through `GameOptions`.

| Slot                | Item            | Price |
| ------------------- | --------------- | ----- |
| Reef Runner shell   | Sunset shell    | 60    |
| Reef Runner shell   | Galaxy shell    | 100   |
| Boat Race sail      | Striped sail    | 50    |
| Boat Race sail      | Rainbow sail    | 90    |
| Boat Race hull      | Gold hull       | 120   |
| Fish Catch bubbles  | Pink bubbles    | 40    |
| Fish Catch bubbles  | Gold bubbles    | 70    |
| Target Shoot target | Starfish target | 70    |
| Target Shoot target | Lifebuoy target | 70    |
| Target Shoot cursor | Coral crosshair | 40    |

Prices are set so one new game's coins (up to 115) buy about one item. The database holds the prices
(`cosmetic_items`) and charges them in `buy_cosmetic(item)`, which checks the balance and writes a negative
`purchase` ledger row in one transaction, locked per student so concurrent buys can't overspend;
`src/lib/cosmetics.ts` mirrors the catalogue (a test keeps them equal). The fishing-line colours in the
original brief became Fish Catch's **catch bubbles**: the burst when a fish is caught (Fish Catch has no line
and no ambient bubbles).

## 13. Do not build

Documented dark patterns in children's apps (Radesky et al. 2022 found manipulative design in about 4 of 5
apps used by 3-5 year olds). Reject any change that adds:

- **Randomized rewards:** loot boxes, mystery chests, spin wheels, random drops.
- **Loss pressure:** daily streaks that reset to zero, decaying or "hungry" pets, time-limited shop items,
  anything that shrinks (the reef, a balance, a collection).
- **Guilt or urgency:** characters sad when the student leaves, countdowns other than a question's own
  timer, "come back" prompts, notifications.
- **Pay or grind:** buying coins; coins for time played, games finished, or replays (§6 pays only for new
  right answers and new stars).
- **Exit friction:** confirmation dialogs or anything else between the student and Exit.
- **Comparison pressure:** extending the leaderboard, ranking students by coins or cosmetics.
- **Upsell on the end screen:** shop links, "you could have earned", locked-item teasers.

## 14. Constraints, budgets, and open items

- **Frame rate:** 60 fps on a low-end Chromebook; each scene stays within 5% of its fps in
  [perf-baseline.md](perf-baseline.md) (`npm run perf`, both renderers). Reef Runner has the least headroom
  (about 47 fps on software WebGL today), so its effects use the smallest particle counts that read well.
- **Accessibility:** keyboard play (§3), reduced motion (§4.3), ✓/✗ not colour alone, sound and music stay mutable (one button).
- **Privacy (COPPA):** no new personal data. Only nickname, class membership, game results, coins, and
  cosmetic choices.
- **Open item F, hosted database:** migrations are applied to the hosted Supabase project by hand and it
  has no migration history. Each DB node's PR (B2, R2, R3, R4) must say "not yet applied to the hosted
  project", and someone with access to the Supabase project has to apply it after merge. Owner not decided.
- **Open item, platform plan:** `srikar-platform-plan` (not merged) notes that `listPlaySessions()` stops at
  1000 rows; the goal column (B2) reads goals through its own RPC so it isn't affected. Its idea of moving
  question text into HTML would change where §4.4's "prompt box" is; revisit if it's adopted.
