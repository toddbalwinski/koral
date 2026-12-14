# Status

What the product does today: `main` as of 2026-12-13 (through `final-fixes`). Which migrations are applied to the hosted
project is tracked in [known-issues.md](known-issues.md) (Unverified). For how it was built see
[changelog.md](changelog.md); for what is missing see [roadmap.md](roadmap.md) and [known-issues.md](known-issues.md).

## Teachers can

- Land on a home page with a card per class: what needs them there, and a picture of the class reef that opens it.
- Get a short walkthrough on their first visit, once per account (replay from Settings -> **Take the tour**).
- Sign in with Google, choose the Teacher role once with an invite code from another teacher (Settings -> **Invite a
  teacher** makes one-time codes that last 14 days), and create classes (each has a join code the teacher can
  replace with a new one, or close to new students). A sidebar lists the
  classes; a class page leads with one fact from its data ("1 of 4 students hasn't played Fractions, which was due
  Nov 3"), then the class code, students, plays, and class average. Games are rows with cover art, due date, who has
  played, the average, Preview, Results, and a More menu.
- Keep games in **folders**, give each its own name, **archive** the finished ones and sort the list (newest, name, due
  date and so on). Students see the folders; archived games disappear for them and keep their results. **Pin** a game
  to the top, give it a **label** (Quiz, Test, Review, Homework, Practice) and **mark it done** (it moves to students'
  Finished and still plays). Students have their own folders, pins and archive for their class's games.
- Use a class's tabs: Games, Students, Insights, **Reef** (the picture, the world, the class goal and the reef's
  switches) and **Settings** (name, grade, leaderboard, coins and shop, reef).
- Change their name, reading options and sound under **Settings**, and delete their account there (a typed phrase).
- See each student's status per game on the roster, profile and gradebook: **Completed** (met the game's goal by the
  due date), **Late** (met it after), **Goal not met yet** (played without meeting it), or **Not started**.
- See a roster, rename or flag a student's name, remove students or delete their data, and turn a class leaderboard on or off, and coins and the shop on or off
  (on by default; coins still accrue when off).
- Build question sets in a full-screen **question builder**: a sidebar lists every question with what it still needs
  and jumps to it; each question folds to one line. Question types: multiple choice, true/false, fill in the blank
  with a word bank, fill in the blank by typing (1-5 accepted answers), a number answer ("3/4" = "0.75"), and pick
  all that apply, put in order, and matching. Start from a sample, or add from the **question bank** (1,049 labelled questions, including
  typed-number arithmetic, grades 3-7 with Virginia SOL topics, and an SOL practice test button; filter by grade, subject, topic, or search). Added questions are editable copies.
- Give a set a subject and tags (only the teacher sees them; New game groups sets by subject). **Save to bank** keeps
  any question in the teacher's own bank, which they can share with every Koral teacher; the bank picker shows Koral's
  bank, My questions, and Shared by teachers.
- Create games from a set in a short form: question set, game (cards with cover art, description, and question
  types; the arcade games are greyed out for sets they can't play (pick-all, order, match, pictures), which play in **Quiz**), due date, difficulty preset (Relaxed / Standard / Challenge; Standard by default, a 30 s timer), and a
  goal (finish the game, or at least 50-100% correct), with a sentence summarizing what students will get.
  "More options" (collapsed) holds the game name, reveal-answers, shuffles, the timer (10-60 s), the speed
  bonus, Reef Runner's lives, endless mode, and endless 3-star target, and **when students can play** (an opening
  day, a closing day, and how many tries; blank means no limit, and practicing missed questions is never limited);
  changing one shows "Custom". Edit settings or questions later (changes are versioned
  so past results stay valid), duplicate a game into another class, preview it, or delete it.
- Draft questions **from a worksheet PDF** with AI, written for the chosen game (its question kinds and answer
  lengths; Gemini, Groq, OpenRouter, Cerebras or Claude, whichever answers first), then check and edit them in
  the builder. One draft at a time, 8 an hour and 20 a day per teacher (10 a minute site-wide); a progress bar,
  and the teacher can keep working while it drafts: a toast (and, if they turn it on, a browser notification)
  says when the questions are ready. Needs at least one provider key as a function secret; see
  [worksheet-import.md](worksheet-import.md).
- Import questions by pasting spreadsheet rows or loading a CSV, add an optional "why" explanation to any question,
  and download the class gradebook as CSV (with last played and why a student may need help). Add a **picture** (with a description) to any question; those play in Quiz.
- Turn missed questions into a **review** for just the students who missed them (from Results), set a student's
  **supports** on the roster (extra time, read-aloud, fewer choices), and see how the class does per **skill**
  (Insights; questions can carry a skill).
- See **insights** for a class: students who may need help and why (low averages, falling scores, due games not
  played), and class progress week by week. Open any student's **profile**: scores over time, every game, the
  questions they get wrong and what they answer, their strengths, and their practice rounds from home. Open any
  game's **attempts** on a profile to see each play question by question: their answer, the right answer, the
  result, the points and how they split (base, speed, streak), and how long they took.
- See results per game: per-question accuracy with the most common wrong answers, a student-by-question grid, and who met the game's goal (finish the game
  set in the game form).

## Admins can

Accounts in the `admins` table (two of the team; Google sign-in with that email). Everything else about the account
stays a normal teacher or student.

- Open **Admin**: how many teachers, students, classes, games and plays, recent errors, and what admins did.
- Find any class or person; rename or regrade a class, give it to another teacher, add or remove students, delete it;
  rename, change the role of, or delete a person.
- **View as** any teacher or student: the real app, as they see it, with a bar saying whose account it is. A
  student's games can be played, but nothing done in their account is saved; changes made as a teacher are real.

## Students can

- Sign in, choose the Student role, and join a class with its code. Home leads with a big **Play next** card (the
  soonest-due game not played yet), then a card per class with its teacher, what's waiting and the average. A class's
  page splits its games into **To do** and **Finished**, by folder, with cover art, best score, and Play; a game that
  isn't open yet, has closed, or is out of tries is greyed and says so ("Opens Dec 9", "Closed", "No tries left").
- Change their name, letters, colours and sound under **Settings**.
- See **My progress** for each class on its own: average, games played, stars, due dates, and every game.
- Read how a game works on its **Start** screen, and again from **?** while playing (the game waits).
- Play assigned games (Target Shoot, Fish Catch, Boat Race, Reef Runner, Bubble Pop, Pearl Drop, Angler Light,
  Reef Defense, Quiz) with sound and each game's own background music (one mute for both; a tick in a timer's last 3 s), a timer when set, points when the
  speed bonus is on, and a streak badge. Every fifth answer is a **Big question** worth double points. Due dates show as gentle nudges, never errors.
- **Quiz**: one question card at a time, for every question type. Tap a choice (or keys 1-4); type a word or a
  number, tick every right answer, put items in order, or match pairs, then Check. The blank fills in with the answer.
- Answer typed word and number questions inside the arcade games too (all but Reef Runner): an answer box comes up
  over the game.
- Target Shoot: a shooting gallery stall (Kenney art). Tap the target with the right answer; while a question is
  open, shoot the ducks gliding along the water for a duck count.
- Boat Race: a top-down race round an island (Kenney pirate ships). Right answers fill your sails; switch
  between the inner and outer line (Space, ↑/↓, tap the sea) to catch wind gusts and miss rocks. The lap and
  place show as you sail; the finish says your place.
- Reef Runner: steer a turtle into the lane with the right answer (arrows, A/D, 1-4, tap, swipe; ↑ or swipe up
  answers early). Between gates, collect pearls and dodge eels and pufferfish coming down the lanes. It swims continuously from gate to gate, scores points with a streak bonus, ends on
  "Level complete!" or when lives run out, and in endless mode keeps going with a running gate count and
  a personal best.
- Pearl Drop: answers sink as pearls; slide the clam under the right one (← →, drag, or tap a column). Angler
  Light: the lure lights nearby fish in the dark; tap a fish, or steer and press Space.
- Reef Defense, a tower defense with real (Kenney CC0) art: fish swim a sandy trail to the reef in waves (a
  countdown, or send the next one early). Right answers (a shell, or 1-4) pay pearls; tap a pad to build a dart,
  cannon, bubble net or rocket tower, tap a tower to upgrade or sell it. New fish over the waves (fast, splitting,
  armoured, a pufferfish boss every fifth wave). Keyboard players' pearls build by themselves. The reef's health is
  the game's own ending ("Reef saved from 4 waves! 85% healthy").
- Get layered feedback on every answer (squash, particle burst, score pop-up, ✓/✗ badges, a combo badge from 3 in a row),
  a "Ready?" pause before the first question (any tap or key skips it), and keys 1-4 in every game. With
  reduced motion turned on there is no shake, particles, or ambient movement.
- Get a short walkthrough of their home on their first visit (replay with **Take the tour**).
- See an end-of-level card: what they got right, stars (1 from 50%, 2 from 80%, 3 at 100%), "New best!", then
  "N questions to practice" (folded, and open when practicing is the next step), and coins earned (10 per question right for the first time, 5 per new star; never for
  replays). Practicing what they missed is the main button when anything was missed; Done goes back.
- Spend coins in the **shop** (10 items across the four games at fixed prices: shells, sails, a hull, catch bubbles,
  targets, a crosshair) and wear them in the games. Hidden when the teacher turns rewards off for the class.
- See **My progress**: average, stars, scores over time, and every game; and **study** any game they've played
  with flashcards of the questions and right answers (when the teacher shows answers).
- Build their class's shared **reef**: class stars unlock creatures, decorations, waters and buildings in the reef
  shop, and students spend their own coins to place them, make them bigger (up to level 3), or move their own.
  **Explore the reef world** opens it as a big underwater world: swim their own fish (made in a customizer), see
  classmates' fish, visit nine districts (minimap, "Take me to"), build on plots, take a photo, and see what's new
  since their last visit. One free starter building per class. The teacher sees who added what, can remove
  things (refunding the coins), explore with a free camera, run a class tour, pause building, hide names on
  fish, and show the reef full screen.
- Do **today's review**: questions they missed come back after 1, 3, 7 and 14 days, and right answers earn coins
  (5 each, up to 25 a day). See their **streak** (a row of dots, one per day) on home and their **badges** on My progress.
  **Cheer** a classmate's reef item once a day, and see the class's **reef goal** and the next unlock as bars showing how close they are.
- Replay, or **practice just the questions they missed** (unscored and hidden from teachers), from the end screen or
  straight from their home screen.
- Choose **easy-to-read letters** (Lexend) or **OpenDyslexic**, and **strong colours**, from the Reading menu
  (remembered on that device; the games use them too).
- Turn on **Read aloud** to hear each question and its choices; after a wrong answer, see the teacher's
  **explanation** of why the right answer is right (when the teacher shows answers).
- Open a top-10 leaderboard ("First L." names) when the teacher enabled it; ranked by points for speed-bonus and Reef Runner games.

## Platform

- Every screen has a URL (refresh, Back, and shared links work); errors are reported to a `client_errors` table.
- Answers are graded on the server for every question type; students get each question rebuilt from an
  allow-list (id, type, prompt, choices), so no answer key can reach them.
- Question bank is data in the database, seeded from `content/question-bank`, readable by teachers only.
- CI (GitHub Actions) runs one job, `CI checks`, on pull requests (not drafts) and on `main`: typecheck, lint,
  format, tests, build, `npm audit`, all migrations on a fresh Postgres 16 with `supabase/tests/behaviors.sql` and
  the generated-types check, then the browser smoke test. Docs-only PRs pass without running them. (Three jobs until
  2026-12-11; merged into one to save Actions minutes, see known-issues.)
- `main` is protected by the "Protect Main" ruleset: pull request required, `CI checks` must pass, no force pushes
  or deletions. Dependabot opens one grouped npm PR and one Actions PR a month.

## Not built yet

Live hosted mode, guest join, limits on who may become a teacher (P2), and
hosting/deployment. See [roadmap.md](roadmap.md) and [backlog.md](backlog.md).
