# Backlog

Every feature idea, grouped by area. [roadmap.md](roadmap.md) says what to do first; finished work is
recorded in [changelog.md](changelog.md). Done items are struck through.

Gap analysis against Kahoot / Gimkit / Quizlet / Blooket (competitor details from memory; verify before quoting).
Sizes: S = under a day, M = 1-3 days, L = a week or more. "Needs DB" = new migration.

## A. Content creation (teacher effort)

1. ~~**Paste / CSV import**~~ DONE (`quick-wins`). (S, no DB). Parse rows "question, right, wrong, wrong, wrong" into a `QuestionSet` and load into `QuestionSetEditor` for review. Pure function in `src/lib/` + tests; reuse `questionSetIssues()`.
2. ~~**Images in questions**~~ DONE (`question-images`; pictures on questions, shown in the Quiz). Left: pictures as answer choices, pictures in the arcade games. Was: **Images in questions and answers** (L, needs DB + Storage). Bucket with RLS (teacher write, class read), optional `imagePath` per question/choice (bump `QuestionSet.version`), upload in the editor, load via signed URL in Phaser scenes. Critical for grades 3-5.
3. ~~**Worksheet upload -> AI draft**~~ DONE (`worksheet-import`, deployed; prompt eval left). (L, needs API key; planned task by task in upgrade-plan chunk 6). Supabase edge function (key as secret, never `VITE_*`); `worksheets` table + `game_content.worksheet_id` already exist. Teacher always reviews in the editor. Works with any provider; Claude API is a fine choice.
4. **More question types** (M each): ~~true/false~~, ~~fill in the blank (word bank and typed)~~, ~~number answer~~, ~~pick all that apply~~, ~~ordering~~, ~~matching~~ DONE (they play in the Quiz game). Left: typed answers inside the arcade games, question-bank rows of the new types.
5. ~~Question bank~~ DONE for built-in content (1,049 questions, grades 3-7 with Virginia SOL topics, `question_bank` table, editor picker). Follow-ups: more topics (especially reading passages, science/social studies depth, Virginia SOL / standards tags), difficulty levels, a "save my question to my own bank" button, teacher-to-teacher sharing and a public library, flagging wrong questions, whole-topic one-click game creation.
6. **Tags and subjects on teachers' own question sets** (S, needs DB): questions can carry a skill (`teaching-loop`, Insights per skill); sets themselves still have no subject or tags.
7. ~~**Question explanations**~~ DONE (`quick-wins`). (S, needs DB-free JSON field): optional "why" text shown after a wrong answer.
8. **Per-question points / difficulty** (S): weight questions; feeds scoring and results.

## B. Game settings and play

9. ~~Per-question timer~~ DONE (branch srikar-speed-bonus-sounds-truefalse-timer); server-side enforcement and per-student extra time done (`class-safety`, `teaching-loop`). Follow-up: audible tick for the last 3 seconds.
10. ~~**Attempts allowed / lock after due date**~~ DONE (`play-limits`: `max_attempts`; a closing day on the due date locks it): per-game max plays; teacher choice whether late play is allowed.
11. ~~**Game availability window**~~ DONE (`play-limits`: `opens_at` / `closes_at`): opens_at / closes_at beside due_at.
12. **More templates** (M each): ~~boat race~~ DONE. ~~reef runner~~ DONE (`reef-runner`). ~~bubble pop~~ DONE (`bubble-pop`). ~~pearl drop, angler light~~ DONE (`new-games`). ~~puffer launch~~ DONE (`puffer-launch`). Next ideas: treasure dive (path + boss), tower defense (planned as Reef Defense, upgrade-plan 7.5), memory match. Also per-game twists, stages and power-ups (chunk 7). Each needs the migration + a scene (see CLAUDE.md; boat-race is the richest example).
13. ~~Sound effects + mute~~ DONE. Follow-ups: background music, volume control, reduced-motion option.
14. **Difficulty ramp / adaptive practice** (M): serve more of the questions a student keeps missing.
15. **Team mode** (M-L): students grouped into teams that share a score.

## C. Rewards and progression (engagement)

16. ~~Points per answer (speed bonus)~~ DONE. Follow-ups: streak bonus points, points on the teacher Results view, cumulative points across games (feeds rewards #17).
17. ~~**Avatars and unlockables**~~ DONE (cosmetics shop `r3-cosmetics`, reef fish avatars). Earned with points (M-L, needs DB): ties to the ocean theme (fish, hats, tanks).
18. ~~**Badges / achievements**~~ DONE (`learning-rewards`). ("5 in a row", "first perfect score", "practice pro") (M, needs DB).
19. ~~**Daily/weekly streaks**~~ DONE (`learning-rewards`). across days (S-M, needs DB).
20. ~~**Class goals**~~ DONE (`learning-rewards`: class reef goal). shared meter the whole class fills up together (M).
21. **Leaderboard options**: all-time vs this week, class-wide across games (S-M); keep teacher opt-in and name shortening.

## D. Student experience

22. ~~**Student progress page**~~ DONE (`student-progress`; badges in `learning-rewards`).
23. **Study modes without score**: ~~flashcards~~ DONE (`student-progress`); "learn" (Quizlet-style) still open (M).
24. ~~**Spaced repetition across games**~~ DONE (`learning-rewards`: today's review). resurface missed questions days later (M, needs DB).
25. ~~**"Retry only what I missed" for past plays**~~ DONE (`quick-wins`: practice from home). (S): a button on the home card using stored `play_answers` (today it is only available right after a round).
26. ~~**Read-aloud (text-to-speech)**~~ DONE (`quick-wins`). via the browser SpeechSynthesis API (S, no DB).
27. **Accessibility pass** (M): ~~dyslexia-friendly font~~, ~~strong colours~~, ~~keys 1-4 in every game~~, ~~reduced motion~~ done. Left: colorblind-safe palette check, larger touch targets, a WCAG 2.1 AA audit.
28. **Guest / nickname join** (L): join by code + nickname without a Google account (Supabase anonymous auth). Decide first; it changes profiles, RLS and the leaderboard. Many grade 3-5 classes lack student Google accounts.

## E. Teacher analytics and classroom tools

29. ~~**CSV export of results**~~ DONE (`quick-wins`, gradebook CSV). (S, no DB).
30. ~~**Per-student drill-down**~~ DONE (student profile, `attempt-history`). (M): all plays, per-question history, trend.
31. ~~**"Assign practice on what the class missed"**~~ DONE (`teaching-loop`). (M): auto-build a game from the lowest-accuracy questions.
32. ~~**Class-level dashboard**~~ DONE (`teacher-insights`). (M): participation, average by game, students not started / overdue.
33. **Notifications / reminders**: overdue summary email or in-app (M, needs backend job).
34. **Archive and rename classes; reorder games** (S).
35. **Co-teachers** (M, needs DB): multiple teachers per class.
36. **Google Classroom roster sync / assignment push** (L).
37. **Standards tagging** (CCSS) on question sets with a standards report (M-L).
38. **Print / PDF of a question set** as a worksheet (S).

## F. Live hosted mode (largest item)

39. Teacher starts a live session; students join with the class code and play together; projector view with live leaderboard (L).

- Supabase Realtime channel per session + `live_sessions` table (game, status, current question).
- Grading stays server-side (`submit_answer`); add timing for speed points.
- Needs a host screen (teacher) and wait/answer screen (student); scenes can be reused per-student or replaced by answer buttons.
- Depends on #9 (timer) and ideally #28 (nickname join).

## G. Platform and quality

40. ~~README~~ DONE (setup, scripts, layout, workflow). Follow-up: a short Supabase project setup guide with screenshots.
41. ~~**E2E tests in CI**~~ DONE (`npm run e2e`, a required check). (M): the app has been exercised in headless Chrome against a mock Supabase API (see architecture.md, Testing); turn that into a committed dev tool, or use Playwright against a seeded test project.
42. **Error monitoring** (Sentry) and basic analytics (S).
43. **Seed script / test fixtures** for demo data (S).
44. **Bundle size**: Phaser chunk is large; already lazy-loaded, consider splitting scenes per template (S).
45. ~~**Rate-limit / abuse checks**~~ DONE (`abuse-limits`). on `join_class` and play RPCs (S-M).
46. **Mobile / tablet layout review** for the game player and editors (M).
47. **i18n** (M): Spanish first, for ESL classrooms.
48. **Privacy / COPPA review** before real classroom use (M, non-code). Retention and deletion are built (`student-privacy`, [privacy.md](privacy.md)); parental consent and a school's review are left.

## H. Found during the audit

49. ~~Teacher Results with points~~ DONE.
50. ~~Shared scene base~~ DONE (`QuestionScene`). Follow-up: share the background/prompt-box drawing helpers if a third game needs them.
51. ~~**Server-side question timing**~~ DONE (`class-safety`). (M, needs DB): store when each question was served; reject late answers; makes the timer and speed bonus trustworthy.
52. ~~**Phaser canvas robustness**~~ DONE (`code-fixes`): a ResizeObserver re-measures games and Reef World on any layout change.
53. ~~**Regenerate `database.types.ts` from the schema**~~ DONE (`generated-types`): `npm run types:gen`, checked in CI.
54. **Continuous deployment** (M, blocked on choosing hosting): deploy the built app on merge to `main` and apply
    new migrations with the Supabase CLI from CI (project ref and access token as repository secrets). Today
    migrations are applied by hand.
55. **Required review**: raise the ruleset's required approvals from 0 to 1 once more than one person merges.

## Suggested next batch

See [roadmap.md](roadmap.md), "Now".
