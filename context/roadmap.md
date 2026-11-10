# Roadmap

What to build next, in priority order. Every item links to its backlog entry (`#n`) for details.
Update this when you finish or reprioritize; move finished work into [changelog.md](changelog.md).

For the longer-term direction (grades 3-10, schools, content v2) and its phases, see
[platform-plan.md](platform-plan.md). Its Phase 0 items (P1-P5) belong in "Now".

## Now (small, high value, independent)

0. **Platform plan Phase 0** (P1-P5): page `listPlaySessions` (silently capped at 1000 rows), stop anyone
   from choosing the teacher role, add URLs/routing, baseline the hosted migration history, error monitoring.

1. **README, CSV export, CSV/paste import** (#40 done, #29, #1): lowers teacher effort, no new infrastructure.
2. **Read-aloud (text-to-speech) and question explanations** (#26, #7): accessibility and learning value, no database change.
3. ~~Teacher Results with points~~ and ~~shared scene base~~ done (see changelog).
4. **Retry-missed from the home screen** (#25): data already stored in `play_answers`.
5. **Real-project verification pass** (see known-issues, Unverified): click through teacher and student flows on the live Supabase project.

## Next (a week or less each)

6. ~~**A fourth game** (#12)~~: Reef Runner done (see changelog). A fifth game can copy Boat Race's pattern
   (generated textures, pooled effects, pacing in a tested helper).
7. **Game feel, rewards, and teacher options** (#16-21, #27): specified in [game-design.md](game-design.md);
   juice kit, presets and goals, stars and coins, end screen, then cosmetics and the class reef.
   No cross-day streaks that reset (see game-design §13).
8. **Student progress page and study modes** (#22, #23): history, improvement, flashcards.
9. **More bank content** (#5 follow-ups): reading passages, deeper science/social studies, standards tags,
   difficulty, "save my question to my bank". Have a teacher review first.
10. **Images in questions** (#2): needs Storage + RLS; critical for the age group.

## Later (large, or blocked on a decision)

11. **Guest / nickname join** (#28): decide first (see known-issues); unblocks live mode.
12. **Live hosted mode** (#39): Realtime sessions, host and player screens, projector leaderboard.
13. **Worksheet upload -> AI draft** (#3): needs an API key in an edge function secret.
14. **Google Classroom sync, co-teachers, standards reports** (#35-37).
15. **Server-side timer enforcement** (#9 follow-up) and a privacy/COPPA review (#48) before real classroom use.

## How to pick

Prefer items that need no database change and keep the app shippable. Anything touching grading,
points, or RLS needs a migration, a local Postgres check, and tests before merging.
