# Roadmap

What to build next, in priority order. Every item links to its backlog entry (`#n`) for details.
Update this when you finish or reprioritize; move finished work into [changelog.md](changelog.md).

For the longer-term direction (grades 3-10, schools, content v2) and its phases, see
[platform-plan.md](archive/platform-plan.md). Its Phase 0 items (P1-P5) belong in "Now".

## Next up (2026-12-06)

Open work is also tracked as GitHub issues (since 2026-12-10): [#127](https://github.com/uva-cs4971-f26/orange-09/issues/127), [#128](https://github.com/uva-cs4971-f26/orange-09/issues/128), [#129](https://github.com/uva-cs4971-f26/orange-09/issues/129), [#130](https://github.com/uva-cs4971-f26/orange-09/issues/130), [#131](https://github.com/uva-cs4971-f26/orange-09/issues/131), [#132](https://github.com/uva-cs4971-f26/orange-09/issues/132).

The chunked plan is [upgrade-plan.md](archive/upgrade-plan.md); chunks 1-3, 6 (worksheet import) and the code fixes are
done. In order:

- [x] Record `goal_progress` and `attempt_details` in the hosted migration history (2026-12-06).
- [ ] **Set the `GEMINI_API_KEY` function secret** so worksheet drafting works (see known-issues).
- [x] Merge the open PRs (#69, #79, #80, #81) on 2026-12-06.
- [x] **`puffer-launch` branch:** merged as #112; its migration is recorded on the hosted project (2026-12-10).
- [ ] **Live click-through** (item 1): seed the "ting" class (`supabase/seed/fake-class.sql`), walk every screen
      on the hosted project, check `client_errors`, record results in [qa-evidence.md](qa-evidence.md), then
      `fake-class-remove.sql`.
- [ ] **P2, who may be a teacher** (item 3, [#128](https://github.com/uva-cs4971-f26/orange-09/issues/128)), then the worksheet prompt eval (upgrade-plan 6.7, [#130](https://github.com/uva-cs4971-f26/orange-09/issues/130)).
- [ ] **Hosting** (item 2, [#127](https://github.com/uva-cs4971-f26/orange-09/issues/127)): Vercel per [deploy.md](deploy.md); waiting on org authorization (asked course staff 2026-12-10).
- [ ] **Games and UI:** upgrade-plan chunks 7 (stages, twists, power-ups, Reef Defense) and 8 (screenshot audit,
      student home and end screen, builder split, mobile pass).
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
   Badges and spaced review are done too (`learning-rewards`). Left: a Quizlet-style "learn" mode.
7. **More bank content** (#5 follow-ups): reading passages, deeper science/social studies, standards tags,
   difficulty, "save my question to my bank". Have a teacher review first.
   Done: typed-number arithmetic topics (`bank-numbers`). Still needs a teacher: passages, standards tags.
8. ~~**Images in questions**~~ done (`question-images`): pictures with descriptions, in the Quiz game.
9. ~~**A sixth game**~~ done (`sixth-game`): Bubble Pop; then Pearl Drop and Angler Light (`new-games`).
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
15. ~~**Worksheet upload -> AI draft**~~ done (`worksheet-import`, deployed). Left: the prompt eval (upgrade-plan 6.7).
16. **Google Classroom sync, co-teachers, standards reports** (#35-37).
17. ~~**Server-side timer enforcement**~~ done (`class-safety`). A privacy/COPPA review (#48) before real classroom
    use is still open; retention and deletion are built (`student-privacy`, see [privacy.md](privacy.md)).

Done since 2026-11-22 (see [changelog.md](changelog.md)): learning rewards, worksheet import, landing page,
security headers and reading fonts, abuse limits, student privacy, two new games, lazy pages, the `app.css`
split, goal-based completion, and attempt history.

## How to pick

Prefer items that need no database change and keep the app shippable. Anything touching grading,
points, or RLS needs a migration, a local Postgres check, and tests before merging.
