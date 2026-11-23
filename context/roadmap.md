# Roadmap

What to build next, in priority order. Every item links to its backlog entry (`#n`) for details.
Update this when you finish or reprioritize; move finished work into [changelog.md](changelog.md).

For the longer-term direction (grades 3-10, schools, content v2) and its phases, see
[platform-plan.md](platform-plan.md). Its Phase 0 items (P1-P5) belong in "Now".

## Next session (to-do, 2026-11-22)

Three focus areas, planned task by task (each tagged Opus or Sonnet) in [upgrade-plan.md](upgrade-plan.md):

1. **Worksheet (PDF / photo) to quiz** (chunk 6): edge function + Claude, drafts reviewed in the builder.
   Settle P2 (who may be a teacher) first, since the tool spends API credit.
2. **More interesting games** (chunk 7): a twist per game, stages inside a round, power-ups, Reef Defense.
3. **Better UI** (chunk 8): screenshot audit first, then student home and end screen, builder, contrast options.

Before any of it: merge #51, #52 and #53, then fix the items under "Code issues to fix" in the upgrade plan.

## Previous session to-do (2026-11-12)

Working through [upgrade-plan.md](upgrade-plan.md), one chunk per PR: (1) join code refresh/lock, server-side
timer, absent students and the reef; (2) practice for a group, accommodations, skills view; (3) daily review,
streaks and badges, class reef goal and cheers; (4) reading/contrast options, offline answers; (5) worksheet to
questions with Claude. Alongside:

- [ ] **Live click-through** (item 1): seed the "ting" class (`supabase/seed/fake-class.sql`), walk every screen on
      the hosted project, check `client_errors`, record results in [qa-evidence.md](qa-evidence.md), then
      `fake-class-remove.sql`.
- [ ] **Migration history:** if migrations 09-11 were pasted in the SQL editor, run
      `node scripts/baseline-migrations.mjs 20261111000011` and paste its SQL (see known-issues).
- [ ] **Hosting** (item 2): Vercel or Netlify per [deploy.md](deploy.md).
- [ ] **Reef World as the default** and **the reef with a real class** (item 12).

## Now (makes it usable by a real class)

1. **Real-project verification pass** (see known-issues, Unverified): click through every teacher and student flow on
   the live project (new look, builder, question types, Quiz, insights, CSV, read-aloud, explanations,
   practice-from-home, URLs and refresh), check `client_errors`, and record the results in
   [qa-evidence.md](qa-evidence.md).
2. **Hosting** (#41): the repo is ready (`vercel.json`, Netlify `_redirects`/`_headers`, security headers);
   follow [deploy.md](deploy.md) to create the project, set the two `VITE_*` variables, and add the URL to
   Supabase Auth. Needs a team account, so it's a manual step.
3. **P2, who may be a teacher** (platform-plan): deferred by the team; needs a decision (invite code, email domain,
   or admin approval). Until then any account can become a teacher and read the bank's answer keys.

## Next (a week or less each)

4. ~~**The class reef**~~ done (`class-reef`): every game-design item is now built.
5. **More question types, round 2** (#4): ~~ordering and matching~~ done (`order-match`). Left: bank rows of
   word-bank/typed-word/pick-all/order/match types (typed numbers done), and typed answers inside the arcade games (needs the HTML question panel, §2c).
6. ~~**Student progress page and study modes**~~ done (`student-progress`): My progress and flashcards.
   Left: badges (#22), a Quizlet-style "learn" mode, spaced repetition (#24).
7. **More bank content** (#5 follow-ups): reading passages, deeper science/social studies, standards tags,
   difficulty, "save my question to my bank". Have a teacher review first.
   Done: typed-number arithmetic topics (`bank-numbers`). Still needs a teacher: passages, standards tags.
8. ~~**Images in questions**~~ done (`question-images`): pictures with descriptions, in the Quiz game.
9. ~~**A sixth game**~~ done (`sixth-game`): Bubble Pop.
10. ~~**Insights follow-ups**~~ done (`insights-followups`): practice rounds on the profile, insights in the CSV.
    Per-topic strengths still wait on topics on sets (#6).

11. ~~**Reef shop**~~ done (`reef-shop`): students spend coins on the class reef.
12. ~~**Reef World**~~ done (`reef-world-data`, #46; migrations applied 2026-11-12): the reef as an explorable
    world with districts, plots, buildings, fish avatars, a tour, a feed and teacher switches. Next: try it on the
    live project and with a real class (prices, caps), check frame rates on a real Chromebook, and decide whether
    the world should replace the picture as the default.

## Later (large, or blocked on a decision)

13. **Guest / nickname join** (#28): decide first (see known-issues); unblocks live mode.
14. **Live hosted mode** (#39): Realtime sessions, host and player screens, projector leaderboard.
15. **Worksheet upload -> AI draft** (#3): moved to "Next session", planned as upgrade-plan chunk 6.
16. **Google Classroom sync, co-teachers, standards reports** (#35-37).
17. **Server-side timer enforcement** (#9 follow-up) and a privacy/COPPA review (#48) before real classroom use.

Done since the last update (see changelog): README (#40), Teacher Results with points, the shared scene base,
Reef Runner, the game-feel and rewards work, the UI/UX pass, the question builder, the new question types (#29),
Phase 0 P1/P3/P4/P5 (#30), teacher insights (#31), and the quick wins: CSV import/export, read-aloud, explanations,
and practice from home (#32).

## How to pick

Prefer items that need no database change and keep the app shippable. Anything touching grading,
points, or RLS needs a migration, a local Postgres check, and tests before merging.
