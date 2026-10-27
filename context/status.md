# Status

What the product does today (main at 75b882f, 2026-10-21). For how it was built see
[changelog.md](changelog.md); for what is missing see [roadmap.md](roadmap.md) and [known-issues.md](known-issues.md).

## Teachers can

- Sign in with Google, choose the Teacher role once, and create classes (each has a join code).
- See a roster, remove students, and turn a class leaderboard on or off.
- Build question sets: type questions, add true/false, start from a sample, or add from the **question bank**
  (588 labelled questions, grades 3-5; filter by grade, subject, topic, or search). Added questions are editable copies.
- Create games from a set: choose a template, due date, reveal-answers, shuffle (questions/choices),
  a per-question timer (10-60 s), and a speed bonus. Edit settings or questions later (changes are versioned
  so past results stay valid), duplicate a game into another class, preview it, or delete it.
- See results per game: per-question accuracy and a student-by-question grid.

## Students can

<<<<<<< HEAD
## Games

- Target Shoot, Fish Catch, Reef Runner (src/games). Reef Runner: a turtle swims through one lane per choice; optional lives (1–5, default 2), endless rounds, and a streak bonus on top of the usual points; no timer (the gates set the pace), ↑ / swipe up to answer early. Protocol: scene emits `answer`, React grades via the server and replies `answer-result` / `answer-failed`.
=======
- Sign in, choose the Student role, and join a class with its code.
- Play assigned games (Target Shoot, Fish Catch, Boat Race) with sound (mutable), a timer when set, points when the
  speed bonus is on, and a streak badge. Due dates show as gentle nudges, never errors.
- Replay, or **practice just the questions they missed** (unscored and hidden from teachers).
- Open a top-10 leaderboard ("First L." names) when the teacher enabled it; ranked by points for speed-bonus games.
>>>>>>> origin/main

## Platform

- Answers are graded on the server; students never receive answer keys.
- Question bank is data in the database, seeded from `content/question-bank`, readable by teachers only.
- CI runs typecheck, lint, format check, tests, and build (all green on `main`).

## Not built yet

Images, other question types, import (CSV/paste/AI), live hosted mode, rewards/avatars, progress pages,
CSV export, accessibility extras, guest join, more games. See [backlog.md](backlog.md).
