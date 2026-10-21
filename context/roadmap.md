# Roadmap

What to build next, in priority order. Every item links to its backlog entry (`#n`) for details.
Update this when you finish or reprioritize; move finished work into [changelog.md](changelog.md).

## Now (small, high value, independent)

0. **Triage the open Dependabot PRs** (GitHub Actions checkout/setup-node, React and React DOM 19.3.1,
   supabase-js 2.118, dev tools): merge each once both CI jobs are green; read release notes for major bumps
   of the Actions, and run the app once after the React and supabase-js updates.

1. **README, CSV export, CSV/paste import** (#40 done, #29, #1): lowers teacher effort, no new infrastructure.
2. **Read-aloud (text-to-speech) and question explanations** (#26, #7): accessibility and learning value, no database change.
3. ~~Teacher Results with points~~ and ~~shared scene base~~ done (see changelog).
4. **Retry-missed from the home screen** (#25): data already stored in `play_answers`.
5. **Real-project verification pass** (see known-issues, Unverified): click through teacher and student flows on the live Supabase project.

## Next (a week or less each)

6. **A fourth game** (#12): Reef Runner next (swim into the right lane). Boat Race shipped; copy its pattern
   (generated textures, pooled effects, pacing in a tested helper).
7. **Rewards and progression** (#16-21): cumulative points, avatars/unlockables, badges, streak days.
   Builds on the points already stored per answer.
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
