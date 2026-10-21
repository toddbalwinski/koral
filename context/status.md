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

- Sign in, choose the Student role, and join a class with its code.
- Play assigned games (Target Shoot, Fish Catch, Boat Race) with sound (mutable), a timer when set, points when the
  speed bonus is on, and a streak badge. Due dates show as gentle nudges, never errors.
- Replay, or **practice just the questions they missed** (unscored and hidden from teachers).
- Open a top-10 leaderboard ("First L." names) when the teacher enabled it; ranked by points for speed-bonus games.

## Platform

- Answers are graded on the server; students never receive answer keys.
- Question bank is data in the database, seeded from `content/question-bank`, readable by teachers only.
- CI (GitHub Actions) runs two required jobs on every push and pull request:
  `Typecheck, lint, test, build` (also `npm audit`) and `Database migrations and behavior tests`
  (all migrations on a fresh Postgres 16, then `supabase/tests/behaviors.sql`).
- `main` is protected by the "Protect Main" ruleset: pull request required, both jobs must pass,
  no force pushes or deletions. Dependabot opens weekly npm and monthly Actions update PRs.

## Not built yet

Images, other question types, import (CSV/paste/AI), live hosted mode, rewards/avatars, progress pages,
CSV export, accessibility extras, guest join, more games. See [backlog.md](backlog.md).
