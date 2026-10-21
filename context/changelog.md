# Changelog

Newest first. Dates are 2026-10 (all work shipped between Oct 13 and Oct 21).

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
