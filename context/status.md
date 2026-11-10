# Status

What the product does today (main plus `reef-runner`, 2026-10-26). For how it was built see
[changelog.md](changelog.md); for what is missing see [roadmap.md](roadmap.md) and [known-issues.md](known-issues.md).

## Teachers can

- Sign in with Google, choose the Teacher role once, and create classes (each has a join code).
- See a roster, remove students, and turn a class leaderboard on or off, and coins and the shop on or off
  (on by default; coins still accrue when off).
- Build question sets: type questions, add true/false, start from a sample, or add from the **question bank**
  (588 labelled questions, grades 3-5; filter by grade, subject, topic, or search). Added questions are editable copies.
- Create games from a set in a short form: question set, game (cards with icon, description, and question
  types), due date, difficulty preset (Relaxed / Standard / Challenge; Standard by default, a 30 s timer), and a
  goal (finish the game, or at least 50-100% correct), with a sentence summarizing what students will get.
  "More options" (collapsed) holds the game name, reveal-answers, shuffles, the timer (10-60 s), the speed
  bonus, and Reef Runner's lives, endless mode, and endless 3-star target; changing one shows "Custom". Edit settings or questions later (changes are versioned
  so past results stay valid), duplicate a game into another class, preview it, or delete it.
- See results per game: per-question accuracy, a student-by-question grid, and who met the game's goal (finish the game
  set in the game form).

## Students can

- Sign in, choose the Student role, and join a class with its code.
- Play assigned games (Target Shoot, Fish Catch, Boat Race, Reef Runner) with sound (mutable), a timer when set, points when the
  speed bonus is on, and a streak badge. Due dates show as gentle nudges, never errors.
- Reef Runner: steer a turtle into the lane with the right answer (arrows, A/D, 1-4, tap, swipe; ↑ or swipe up
  answers early). It swims continuously from gate to gate, scores points with a streak bonus, ends on
  "Level complete!" or when lives run out, and in endless mode keeps going with a running gate count and
  a personal best.
- Get layered feedback on every answer (squash, particle burst, score pop-up, ✓/✗ badges, a combo badge from 3 in a row),
  a "Ready?" pause before the first question (any tap or key skips it), and keys 1-4 in every game. With
  reduced motion turned on there is no shake, particles, or ambient movement.
- See an end-of-level card: what they got right, stars (1 from 50%, 2 from 80%, 3 at 100%), "New best!", the
  questions to practice, and coins earned (10 per question right for the first time, 5 per new star; never for
  replays). Practicing what they missed is the main button when anything was missed; Done goes back.
- Spend coins in the **shop** (10 items across the four games at fixed prices: shells, sails, a hull, catch bubbles,
  targets, a crosshair) and wear them in the games. Hidden when the teacher turns rewards off for the class.
- Replay, or **practice just the questions they missed** (unscored and hidden from teachers).
- Open a top-10 leaderboard ("First L." names) when the teacher enabled it; ranked by points for speed-bonus and Reef Runner games.

## Platform

- Answers are graded on the server; students never receive answer keys.
- Question bank is data in the database, seeded from `content/question-bank`, readable by teachers only.
- CI (GitHub Actions) runs three jobs on every push and pull request: `Typecheck, lint, test, build`
  (also `npm audit`), `Database migrations and behavior tests` (all migrations on a fresh Postgres 16, then
  `supabase/tests/behaviors.sql`), and `Browser smoke test`.
- `main` is protected by the "Protect Main" ruleset: pull request required, the database job must pass, the
  branch must be up to date with `main`, no force pushes or deletions. Dependabot opens weekly npm and monthly
  Actions update PRs.

## Not built yet

Images, other question types, import (CSV/paste/AI), live hosted mode, rewards/avatars, progress pages,
CSV export, accessibility extras, guest join, more games. See [backlog.md](backlog.md).
