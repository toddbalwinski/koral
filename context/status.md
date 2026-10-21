# Status (2026-10-21, main at 414a600)

## Teacher features

- Google sign-in, one-time role choice. Classes with join codes, roster, remove students.
- Question sets: editor (`QuestionSetEditor`) with versioned saves; saved library reusable across games.
- Games: create / edit / delete; due date; reveal-answers toggle; shuffle questions and/or choices; duplicate into any of the teacher's classes (shares questions); preview (graded locally, nothing saved).
- Results view per game (per-question accuracy); class opt-in leaderboard toggle.
- Per-game timer (10-60s per question; time-out counts as wrong) and Kahoot-style speed bonus (500-1000 points per correct answer by speed; flat 1000 when off).
- True/false questions in the editor ("+ Add true/false", "Make true/false"); stored as a two-choice question with exact choices True/False, never shuffled.

## Student features

- Join by code, play, due-date nudges (never red), best score per game.
- 🏅 points counter when the speed bonus is on; leaderboard ranks by points for those games.
- Sound effects (synthesized, no audio files) with a 🔊/🔇 mute toggle remembered in localStorage.
- 🔥 streak badge, "Practice N missed" after a round (unscored, hidden from teachers), "🏆 Top scores" dialog when the class leaderboard is on (names shown as "First L.").

## Games

- Target Shoot, Fish Catch, Reef Runner (src/games). Reef Runner: a turtle swims through one lane per choice; optional lives (1–5, default 2), endless rounds, and a streak bonus on top of the usual points; no timer (the gates set the pace), ↑ / swipe up to answer early. Protocol: scene emits `answer`, React grades via the server and replies `answer-result` / `answer-failed`.

## Platform

- Server-side grading RPCs: `get_game_for_play`, `start_play(game, only_ids)`, `submit_answer`, `finish_play`, `class_leaderboard`, `save_question_set`.
- Migrations: init, secure_grading, question_set_versions, game_due_dates, fish_catch_template, game_settings_practice_leaderboard, speed_bonus_and_timer (all must be applied to Supabase).
- Points formula lives in two places that must match: `src/lib/scoring.ts` and `submit_answer()` in the speed_bonus_and_timer migration. Elapsed time is reported by the browser (clamped by the server), so it is not cheat-proof.
- CI: typecheck, lint, format:check, test, build. Tests: questionSet, results.pickPlays, shuffle, scoring, true/false.

## Known issues / unverified

- Scenes were exercised in headless Chrome through a temporary harness (timer, timeout, speed points, true/false, shuffle mapping, mute): all passed. The teacher/student screens with real Supabase still need a manual pass.
- Browser flows were only partly tested by hand (Fish Catch label mirroring was found and fixed that way). SQL was verified in a local Postgres, not yet exercised through the live app end to end.
- Fish Catch: untested with 4 choices on small screens.
- README is minimal.

## Gaps

See next-steps-and-future-implementations.md.
