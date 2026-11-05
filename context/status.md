# Status

What the product does today (main plus `reef-runner`, 2026-10-26). For how it was built see
[changelog.md](changelog.md); for what is missing see [roadmap.md](roadmap.md) and [known-issues.md](known-issues.md).

## Teachers can

- Sign in with Google, choose the Teacher role once, and create classes (each has a join code).
- See a roster, remove students, and turn a class leaderboard on or off.
- Build question sets: type questions, add true/false, start from a sample, or add from the **question bank**
  (588 labelled questions, grades 3-5; filter by grade, subject, topic, or search). Added questions are editable copies.
- Create games from a set: choose a template, due date, reveal-answers, shuffle (questions/choices),
  a per-question timer (10-60 s), and a speed bonus. Reef Runner swaps the timer for lives (off or 1-5,
  default 2) and an endless mode. Edit settings or questions later (changes are versioned
  so past results stay valid), duplicate a game into another class, preview it, or delete it.
- See results per game: per-question accuracy, a student-by-question grid, and who met the game's goal (finish the game
  by default; goals can't be set in the form yet).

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
- Replay, or **practice just the questions they missed** (unscored and hidden from teachers).
- Open a top-10 leaderboard ("First L." names) when the teacher enabled it; ranked by points for speed-bonus and Reef Runner games.

## Platform

- Answers are graded on the server; students never receive answer keys.
- Question bank is data in the database, seeded from `content/question-bank`, readable by teachers only.
- CI runs typecheck, lint, format check, tests, and build (all green on `main`).

## Not built yet

Images, other question types, import (CSV/paste/AI), live hosted mode, rewards/avatars, progress pages,
CSV export, accessibility extras, guest join, more games. See [backlog.md](backlog.md).
