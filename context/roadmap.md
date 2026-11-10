# Roadmap

What to build next, in priority order. Every item links to its backlog entry (`#n`) for details.
Update this when you finish or reprioritize; move finished work into [changelog.md](changelog.md).

For the longer-term direction (grades 3-10, schools, content v2) and its phases, see
[platform-plan.md](platform-plan.md). Its Phase 0 items (P1-P5) belong in "Now".

## Now (small, high value, independent)

1. **Merge the open work** (2026-11-10): push `question-builder` and `question-types` (stacked) and open one PR.
   Their two migrations are already applied to the hosted project, so `main` is behind the database until it merges.
2. **Real-project verification pass** (see known-issues, Unverified): click through teacher and student flows on the
   live Supabase project, including the new look, the question builder, every question type, and a Quiz game.
3. **Hosting** (#41): there is no deploy yet, so the UI pass, builder, and Quiz reach nobody until someone hosts a build.
4. **Platform plan Phase 0** (P1-P5): page `listPlaySessions` (silently capped at 1000 rows), stop anyone
   from choosing the teacher role, add URLs/routing, baseline the hosted migration history, error monitoring.
5. **CSV export, CSV/paste import** (#29, #1): lowers teacher effort, no new infrastructure.
6. **Read-aloud (text-to-speech) and question explanations** (#26, #7): accessibility and learning value, no database change.
7. **Retry-missed from the home screen** (#25): data already stored in `play_answers`.

## Next (a week or less each)

8. **The class reef** (game-design §11): the last game-design item; juice, presets, goals, stars, coins, the end
   screen, and cosmetics are done. No cross-day streaks that reset (§13).
9. **More question types, round 2** (#4): ordering and matching (Quiz first), question-bank rows of the new types,
   and typed answers inside the arcade games (needs the HTML question panel, platform-plan §2c).
10. **Student progress page and study modes** (#22, #23): history, improvement, flashcards.
11. **More bank content** (#5 follow-ups): reading passages, deeper science/social studies, standards tags,
    difficulty, "save my question to my bank". Have a teacher review first.
12. **Images in questions** (#2): needs Storage + RLS; critical for the age group.
13. **A sixth game** (#12): copy Boat Race's pattern (generated textures, pooled effects, pacing in a tested helper).

## Later (large, or blocked on a decision)

14. **Guest / nickname join** (#28): decide first (see known-issues); unblocks live mode.
15. **Live hosted mode** (#39): Realtime sessions, host and player screens, projector leaderboard.
16. **Worksheet upload -> AI draft** (#3): needs an API key in an edge function secret.
17. **Google Classroom sync, co-teachers, standards reports** (#35-37).
18. **Server-side timer enforcement** (#9 follow-up) and a privacy/COPPA review (#48) before real classroom use.

Done since the last update (see changelog): README (#40), Teacher Results with points, the shared scene base,
Reef Runner, the game-feel and rewards work, the UI/UX pass, the question builder, and the new question types.

## How to pick

Prefer items that need no database change and keep the app shippable. Anything touching grading,
points, or RLS needs a migration, a local Postgres check, and tests before merging.
