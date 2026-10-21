# Status (2026-10-21, main after merging srikar-features-10-21)

## Teacher features

- Google sign-in, one-time role choice. Classes with join codes, roster, remove students.
- Question sets: editor (`QuestionSetEditor`) with versioned saves; saved library reusable across games.
- Games: create / edit / delete; due date; reveal-answers toggle; shuffle questions and/or choices; duplicate into any of the teacher's classes (shares questions); preview (graded locally, nothing saved).
- Results view per game (per-question accuracy); class opt-in leaderboard toggle.

## Student features

- Join by code, play, due-date nudges (never red), best score per game.
- 🔥 streak badge, "Practice N missed" after a round (unscored, hidden from teachers), "🏆 Top scores" dialog when the class leaderboard is on (names shown as "First L.").

## Games

- Target Shoot, Fish Catch (src/games). Protocol: scene emits `answer`, React grades via the server and replies `answer-result` / `answer-failed`.

## Platform

- Server-side grading RPCs: `get_game_for_play`, `start_play(game, only_ids)`, `submit_answer`, `finish_play`, `class_leaderboard`, `save_question_set`.
- Migrations: init, secure_grading, question_set_versions, game_due_dates, fish_catch_template, game_settings_practice_leaderboard (all must be applied to Supabase).
- CI: typecheck, lint, format:check, test, build. Tests: questionSet, results.pickPlays, shuffle.

## Known issues / unverified

- Browser flows were only partly tested by hand (Fish Catch label mirroring was found and fixed that way). SQL was verified in a local Postgres, not yet exercised through the live app end to end.
- Fish Catch: untested with 4 choices on small screens.
- README is minimal.

## Gaps

See next-steps-and-future-implementations.md.
