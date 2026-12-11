# Evidence for the technical report: Software Engineering Practice

Collected 2026-12-10 from GitHub (`gh`), the hosted Supabase project, and this folder. The counts below come from the
repository, not from memory. Where something didn't happen, this file says so.

Snapshot: 112 merged pull requests (#1-#125, 2026-10-21 to 2026-12-09); 100 by people, 12 by Dependabot. What
changed on 2026-12-10 is listed under "Changes on 2026-12-10" at the end.

## 1. Code review

**Required review: on for 15 minutes on 2026-12-10, then off.** When on, the ruleset requires one approving review
from someone other than the author, and a new push dismisses earlier approvals.

- 14:05 EST: turned on.
- 14:20 EST: turned off, so PRs could be merged without waiting for a teammate.
- It was **still off** when #138 merged. It was not turned back on after #136, as an earlier version of this file
  said. When it is turned back on, record the time here.

**Every PR merged so far (#1-#138) was merged without a review.** That includes #135, #136, #137 and #138, which
had reviews requested from teammates but not given. The rule was not on before 2026-12-10, and this file doesn't
present it as if it had been. No PR has yet been merged with a review.

**What happened before that.** No merged PR has a GitHub review (approve, comment or request changes) from anyone, the author
included, and no PR has an inline review comment. The only PR conversations are #1 (one note by its author), #9
(a request to Copilot to resolve merge conflicts, which it did) and #74 (the author's notes on design-check fixes).
So: **0 of 112 merged PRs had a review from someone other than the author.** We can't point to a review whose
feedback changed the code, and we don't claim one.

Who merged: the author merged their own PR in 97 cases. 15 PRs show no merger because they landed as part of an
integration branch (below).

**How the team coordinated instead.**

- **Protected `main`** (ruleset "Protect Main", since `srikar-docs-protected-main`, #8, 2026-10-21): every change
  arrives as a PR, the branch must be up to date with `main`, and all three CI jobs must pass. There are no force
  pushes or deletions, and the bypass list is empty. It requires **0 approvals** (1 only from 14:05 to 14:20 EST on 2026-12-10).
- **Integration branches**: open PRs from different people were merged into one branch and tested together before
  reaching `main`. Examples: #28 (dependency updates, platform plan, cosmetics shop #26), #82 (#80, #81, #69, #79),
  #87 (#83-#86). Each original PR still shows as merged.
- **PR template** (`.github/pull_request_template.md`), which asks every PR to:
  - pass typecheck, lint, format, tests and build
  - make database changes as a new migration, with regenerated types and behavior tests
  - say whether the migration has been applied to the hosted project
  - update `context/`
- **"Review before merging" hand-off**: #79 (Todd's art update) was titled for review and was merged through
  integration branch #82, not straight to `main`.
- **Shared written context**: 95 of the 100 PRs by people update `context/`. Before starting, each teammate reads
  `changelog.md`, `status.md`, `known-issues.md` and `roadmap.md`.
- **Automated review in place of a person**:
  - CI catches type, lint, formatting, unit, database-behavior and browser-smoke failures.
  - The Supabase security advisor and the design linters (taste and impeccable) were run and their findings fixed
    (section 5).
  - 215 of the 383 commits in `main`'s history carry a `Co-Authored-By: Claude` trailer: 152 by Srikar, 57 by Todd
    and 6 by Zachary. The AI coding assistant wrote code under a person's direction; it is not a reviewer.

**From 2026-12-10:** see "Required review" at the end of this file for the exact rule and the first PRs under it.

## 2. Issue tracking

**GitHub Issues:** none were used until 2026-12-10 (`gh issue list --state all` returned 0). On 2026-12-10 we opened
six issues for the real remaining work. Each one cites the in-repo entry it came from:

| Issue | Title                                                 | Label         | From                                         |
| ----- | ----------------------------------------------------- | ------------- | -------------------------------------------- |
| #127  | Deploy to Vercel once org authorization is granted    | deployment    | deploy.md, D4                                |
| #128  | Decide and enforce who may be a teacher (P2 / D1)     | security, bug | known-issues, platform-plan P2               |
| #129  | Measure every game on a real school Chromebook (D5)   | evaluation    | known-issues, perf-baseline                  |
| #130  | Evaluate worksheet-import accuracy (upgrade-plan 6.7) | evaluation    | roadmap, backlog #3                          |
| #131  | Student sign-in without a Google account (D8 / #28)   | enhancement   | known-issues, backlog #28                    |
| #132  | Run a counterbalanced user study                      | evaluation    | team report plan (not previously in context) |

**GitHub Projects:** not checked. The token lacks the `read:project` scope, and no board is referenced anywhere in
the repo, so we don't claim one.

**In-repo tracking (what we actually used):**

- [qa-evidence.md](qa-evidence.md): each proposal user story mapped to its evidence, plus a triaged defect log
  D1-D11 (added in #25, 2026-11-05).
- [backlog.md](backlog.md): every feature idea, numbered, sized (S/M/L), struck through when done, with the branch
  that did it.
- [roadmap.md](roadmap.md): what's next, in order.
- [known-issues.md](known-issues.md): limits, unverified items, open risks, and the hosted project's state.
- [changelog.md](changelog.md): one section per branch.

**Defect log status (D1-D11):**

| Defect | What                                                 | Status on 2026-12-10                                                                          |
| ------ | ---------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| D1     | Anyone can choose the teacher role                   | Fixed in #137 (2026-12-10, merged without review)                                             |
| D2     | No URLs (Back leaves, refresh loses place)           | Fixed in #30 `phase-0` (history-API router, `src/app/router.ts`)                              |
| D3     | Play list stops at 1000 rows silently                | Fixed in #30 (`allPages()`); batching for large classes in #65 and #114                       |
| D4     | Never exercised end to end on the hosted project     | Partly: hosted DB matches `main`; full pass needs the live site (#127)                        |
| D5     | No real Chromebook frame rates                       | Open (#129)                                                                                   |
| D6     | Timer trusts the browser's elapsed time              | Fixed in #49 `class-safety` (server-side question start times, 5 s / 2 s tolerances)          |
| D7     | Join-code collision shows an error                   | Fixed in #49 (retry on `unique_violation`, `20261112000000_class_safety.sql`)                 |
| D8     | Google-only sign-in                                  | Open (#131)                                                                                   |
| D9     | Bank picker stays open after "Add"                   | Fixed in #135 (2026-12-10, merged without review)                                             |
| D10    | Main JS chunk over 500 kB                            | Fixed: #56 (Phaser out of the main bundle) and #73 (pages per visitor); main chunk 451 kB now |
| D11    | Two proposal criteria still "Observable condition 2" | Open: in the proposal document, not the repo                                                  |

## 3. Deployment

**How a change reaches production today:**

1. Branch, then PR. CI runs (one job, `CI checks`, since 2026-12-11; three jobs before). The ruleset requires it to
   pass. Until 2026-12-11 the branch also had to be up to date with `main`.
2. Merge to `main`.
3. **Database**: the `Deploy database` workflow (`.github/workflows/deploy-db.yml`) runs `supabase db push` on pushes
   to `main` that touch `supabase/migrations/`. **Automatic since 2026-12-10**, when the `SUPABASE_DB_URL` repository
   secret was set. Its first real run (started by hand that day) connected through the Session pooler and reported
   "Remote database is up to date." Before that, its 10 runs had all "succeeded" by exiting early, and migrations
   were applied by hand with the Supabase MCP tool or the CLI, each recorded under its repo version (known-issues).
4. **Edge function**: deployed by hand (`supabase functions deploy draft-questions` or the MCP tool). The function
   is `draft-questions`, at v4 on 2026-12-10.
5. **Website**: not hosted yet (below).

**Hosted Supabase matches `main` (checked 2026-12-10):**

- The migration history lists all 54 migrations in `supabase/migrations/`, through
  `20261207000002_puffer_launch_template`. That last one was recorded on 2026-12-10, see #126.
- `draft-questions` v4 contains the Gemini code on `main`. It still needs the `GEMINI_API_KEY` secret.
- Security advisor (2026-12-10): no errors. Remaining notes:
  - 39 functions are callable by signed-in users. These are the app's intended RPCs; each checks the caller.
  - 5 tables have RLS on and no policies. They are reached only through those functions.
  - Leaked-password protection is off. The app signs in only with Google.

**What makes it deploy-ready:**

- `vercel.json`: Vite build, SPA rewrite to `index.html`, and security headers including a Content-Security-Policy
  that allows only the app and Supabase (#70).
- `public/_headers` and `public/_redirects`: the same rules for Netlify. A unit test keeps the two header copies
  identical.
- [deploy.md](deploy.md): the first-deploy steps, environment variables, Supabase Auth URLs, and a smoke check (#34).
- The production build passes in CI on every PR. The browser smoke test runs the built app.

**What is blocked:** hosting on Vercel needs the `uva-cs4971-f26` GitHub organization to authorize the Vercel app.
The team asked course staff for this on **2026-12-10**. It is tracked in #127. Until then there is no public URL, and
the live-site checks (D4) can't be done.

## 4. CI/CD

**Workflows** (`.github/workflows/`):

- `ci.yml`, on PRs and `main`, had three jobs until 2026-12-11 (now one job, `CI checks`, running the same steps in
  this order: check, database, smoke; see known-issues, GitHub Actions budget):
  - **Typecheck, lint, test, build**: `npm ci`, `typecheck`, `lint`, `format:check`, `npm test`, `build`, then
    `npm audit --omit=dev --audit-level=high`.
  - **Browser smoke test**: `npm run e2e`. Headless Chrome runs the real built app against an in-memory Supabase;
    100 steps, covering both walkthrough tours, a full play, building and saving a question, and the worksheet
    import.
  - **Database migrations and behavior tests**: Postgres service; every migration from empty, then
    `supabase/tests/behaviors.sql` and `concurrency.sh`. It then runs `npm run types:gen` and fails if
    `src/lib/database.types.ts` differs from the migrations (generated-types check, #85).
- `deploy-db.yml`: `supabase db push` on migration changes to `main`. Active since 2026-12-10 (section 3).

**Required by "Protect Main":** all three CI jobs, with "strict" (the branch must be up to date with `main`),
until 2026-12-11; since then the single `CI checks` job, without "strict". The
smoke test was made required on 2026-12-02 (#78).

**Dependabot** (`.github/dependabot.yml`): npm weekly, with dev tools grouped and at most 5 open PRs; GitHub Actions
monthly. 12 Dependabot PRs merged (#2, #3, #5-#7, #23, #42, #43, #53, #63, #64, #69).

**Pass rate (`gh run list`, 2026-12-10):**

- CI on `main`: **97 of 97 runs succeeded** (2026-10-21 onward).
- Across all branches: 459 succeeded, 26 failed, 11 cancelled, out of 496.
- The 26 failures were on PR branches and stopped those changes before they reached `main`.

**Exception (2026-12-11):** GitHub Actions stopped starting jobs at 06:03 UTC because the course organization's
minutes or spending limit ran out. The ruleset was turned off long enough to merge #151, #156, #149 and
`context-cleanup`, then turned back on. Each of those PRs was brought up to date with `main` and passed the full
suite locally first: typecheck, lint, format, unit tests, build, database tests and the smoke test. #149's
migration was applied to the hosted project by hand, because the deploy workflow is an Action too. Details are in
[known-issues.md](known-issues.md). CI now runs only on pull requests and `main`, which halves the minutes per PR.

## 5. Quality wins: checks that caught real problems

- **Concurrent purchases** (#26, `r3-cosmetics`):
  - `supabase/tests/concurrency.sh` runs two buys at once.
  - With the per-student lock removed, the balance went to -30 coins and the check failed. With the lock, one buy
    goes through and the other is refused (qa-evidence.md, "Bought with coins").
  - It passed again on 2026-12-10.
- **Supabase security advisor**:
  - #67 (`db-advisor-fixes`, 2026-12-01): RLS helpers could be called while signed out; they are now limited to
    signed-in users, with a behavior test.
  - #84 (`lock-game-is-mine`, 2026-12-06): `game_is_mine()` is no longer callable through the API.
- **Generated-types check** (#85): the first regeneration exposed a live bug. `buy_reef_item` was called without
  `at_x`/`at_y`, which PostgREST rejects (`PGRST202`) on the hosted project. The e2e mock had hidden it.
- **Deliberate-break checks**: a test was broken on purpose to prove it catches the fault.
  - #25: a role change allowed, a question set edited in place.
  - #21: practice plays paying coins, a wrong endless rule.
  - #19: practice plays counted, other students shown.
  - #75: two breaks in the goal rule.
  - #76: a dropped streak split.
  - All were caught.
- **Silent data loss found in a code pass** (#30, `phase-0`): teacher stats stopped at Supabase's 1000-row limit.
  Paging was added.
- **Audits** (#65): one request with every play id outgrew the URL limit after a few hundred plays; reads are now
  batched. Taps could land off target after the layout moved; the canvas is now re-measured.
- **Bundle size** (#56, #73):
  - Phaser had leaked into the main bundle through `EventBus.ts` (2.0 MB). #56 cut it to 648 KB.
  - #73 split pages per visitor. The main chunk is 451 kB on 2026-12-10.
- **Hosted crash** (#114, `known-issues`): a game saved with an unknown template (from another branch on the shared
  database) crashed the dashboard right after sign-in. Fixed, with a test.
- **Race on try limits** (#105): plays started together could all finish past `max_attempts`. A trigger with an
  advisory lock now prevents it, with a behavior check.
- **UI defects found by the design inspectors**:
  - #52: the class code's "New code" / "Close joining" were navy on navy, a 1.1:1 contrast.
  - #55: link-styled buttons were underlined.
  - (These are the #52/#55 fixes. The walkthrough itself is #83, and its changelog entry records no bug fixes.)

## 6. Maintainability

- **Module boundaries, enforced by ESLint** (`eslint.config.js`, `no-restricted-imports`): only `src/app/` may
  import `@/app`, and `src/lib/` may not import Phaser or `@/games`. CLAUDE.md adds:
  - Phaser stays out of the main bundle.
  - Eagerly loaded modules use `import type` from Phaser only.
  - Game code imports only pure `@/lib` modules.
- **Never edit an applied migration** (README, `architecture.md`, PR template). There are 54 forward-only
  migrations, and every enum value goes in its own file.
- **Generated database types** (`src/lib/database.types.ts`, `npm run types:gen`). CI fails when they're stale.
- **Question bank as validated data**: `content/question-bank/*.mjs`, 1,049 questions. `npm test` checks lengths,
  duplicates and arithmetic answers, and `npm run bank:build` generates the seed migration. New questions are
  appended so their slugs stay stable.
- **Server-side rules, mirrored client-side**: `submit_answer()` / `grading.ts`, the scoring, stars and coins
  formulas, and shop prices. Tests compare the mirrors.
- **Tests**: 68 unit/component test files with 460 tests, 54 migrations replayed from empty with the behavior tests,
  and a 100-step smoke test. 70 of the 100 PRs by people touch tests; 42 add migrations.
- **Docs per PR**: `context/` is updated in 95 of the 100 PRs by people. CLAUDE.md is the working agreement.
- **Performance budget**: `npm run perf` measures each game. A scene change must stay within 5% of
  [perf-baseline.md](perf-baseline.md).
- **Structure refactor (2026-12-10/11, #142-#151)**: nine structure-only PRs, each changing one area, and each
  with a characterization test that was run against the old code and passes before and after.
  - Functions over 300 lines: 7 -> 0. Source files over 300 lines: 32 -> 22. Longest function: 657 -> 237 lines.
  - Repeated blocks merged into one: four validation loops, four switch handlers, four menu actions, and a list
    written twice.
  - Calculations moved into tested `src/lib` modules (`gradebook`, `studentPlays`, `questionList`, `reefPlacing`,
    `quizAnswer`, and others). The edge function's handler is split into request validation, provider choice,
    usage logging and the reply.
  - Unchanged: every URL, `data-tour` target and status code, the main chunk at 452.88 kB, and the mirrored rules.
  - Honest caveat: the count of functions over 50 lines went up (124 -> 148), because big components became
    several mid-sized ones.
  - Left as issues, with reasons: the game scenes (#152), the base scene (#153), the remaining long components
    (#154), and #115's migration order (#155).
  - Details: [code-structure.md](code-structure.md).

## 7. Contributions (by area, from PR authorship and the files each PR touched)

- **Todd Balwinski** (17 PRs, #1-#26, #75, #76, #79):
  - Game feel and progression: the design spec (#14), the juice kit and its use in the games (#17, #20), stars
    (#15), coins ledger (#21), cosmetics shop (#26), end screen (#24).
  - Teacher settings: presets and goals in the UI and database (#16, #19, #22).
  - The performance harness and baseline (#13), and QA evidence with the defect log (#25).
  - Reef Runner (#9), goal-based completion (#75), attempt history (#76), and an art update for every game (#79).
  - Areas: games, database rules, teacher UI, testing.
- **Srikar Nadella** (80 PRs, #8-#111, #124, #125):
  - Repo process: protected `main` (#8), CI database tests, generated types, deploy workflow, hosting config.
  - Teacher UI: question builder and question types (#29), insights (#31), the teaching loop (#50), teacher bank
    and sharing (#90), play limits (#103).
  - Student UI: progress and study mode (#37), Reef World (#35, #45, #46), kids' home (#102).
  - Security and privacy: class safety (#49), advisor fixes (#67, #84), student privacy (#72), CSP (#70).
  - Games: Bubble Pop, Pearl Drop, Angler Light and Reef Defense, plus the art rebuilds (#107-#111, #124).
  - Content: the SOL question bank (#100).
  - Worksheet import (#60, #81, #125), and most of `context/`.
- **Zachary Bernas** (3 PRs, #112-#114, 2026-12-07):
  - Puffer Launch (#112).
  - Demo mode and the Gemini drafting path (#113).
  - The known-issues sweep (#114): the hosted crash fix and id batching.
  - Owns the hosted Supabase project.
- **Dependabot**: 12 dependency PRs.

## 8. Scope: planned vs delivered

The proposal document isn't in this repo. "Planned" is the proposal as the team summarized it for this report.

| Area                          | Planned (proposal) | On `main` (2026-12-10)                                                                                                                                                                                                                                                                   | When / PR                                                            |
| ----------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Question types                | 3                  | 8: multiple choice, true/false, word-bank blank, typed word, number, pick all, order, match; plus pictures                                                                                                                                                                               | #29, #36 (11-10/11), #39; typed in arcade games #92 (12-06)          |
| Games                         | 3-4                | 10 templates: 9 arcade (Target Shoot, Fish Catch, Boat Race, Reef Runner, Bubble Pop, Pearl Drop, Angler Light, Reef Defense, Puffer Launch) + Quiz                                                                                                                                      | #9 (10-28), #29, #40 (11-11), #74 (12-02), #93 (12-06), #112 (12-07) |
| Reef (stretch)                | Stretch            | Delivered: class reef, reef shop, explorable Reef World                                                                                                                                                                                                                                  | #35, #45 (11-11), #46 (11-12)                                        |
| AI worksheet import (stretch) | Stretch            | Delivered and deployed (Gemini or Claude), with a 20-a-day limit. Never run with a real key; accuracy not evaluated (#130)                                                                                                                                                               | #60 (11-23), #81 (12-06), #113 (12-07), #125 (12-09)                 |
| Grades                        | 3-5                | 3-7, with a 1,049-question Virginia SOL bank and practice tests                                                                                                                                                                                                                          | #99, #100 (12-07)                                                    |
| Student data                  | Nickname only      | **Not as planned.** Google sign-in gives each student a real name (`profiles.display_name`). Mitigations: classmates see only "First L."; teachers can rename, flag or delete; old data is purged daily; no third parties ([privacy.md](privacy.md)). Nickname join is still open (#131) | #72 (12-02)                                                          |

**When and why scope changed.**

- On 2026-11-04, after the core loop worked, the team wrote [platform-plan.md](archive/platform-plan.md) (merged in #12,
  2026-11-10): "from a grade 3-5 game app to a grade 3-10 teaching platform".
  - It records the reason: the app did the core loop well but was not "a platform a school could adopt for a whole
    year".
  - It set the order: fix-first items (Phase 0, #30), then content, teaching and engagement features. That is
    where the extra question types, insights, the reef and AI import came from.
- [upgrade-plan.md](archive/upgrade-plan.md) (2026-11-23, #54) planned the next chunks after a comparison with Kahoot,
  Blooket, Gimkit and others.
- Grades 6-7 arrived with the SOL bank (#99, #100). The docs don't record a separate reason.
- Nickname-only student data was not delivered because sign-in stayed on Google. It is recorded as an open
  decision since the first QA pass (D8, #25).

## Full test run (2026-12-10, `main` at the merge of #125)

| Command                | Result                                                                                                                 |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`    | Pass                                                                                                                   |
| `npm run lint`         | Pass                                                                                                                   |
| `npm run format:check` | Pass. It had failed locally on a git-ignored design-audit report, which is now in `.prettierignore`; CI was unaffected |
| `npm test`             | Pass: 68 files, 460 tests                                                                                              |
| `npm run build`        | Pass. Main chunk 451 kB (130 kB gzipped); Vite still warns about one lazy chunk over 500 kB (Phaser)                   |
| `npm run test:db`      | Pass: 54 migrations from empty, "All database checks passed", concurrency check passed (fresh local Postgres)          |
| `npm run e2e`          | Pass: 100 of 100 steps, no page errors                                                                                 |

## Required review (on 14:05-14:20 EST on 2026-12-10)

The "Protect Main" ruleset was changed through the GitHub API on 2026-12-10 at 14:05 EST (`updated_at`
2026-12-10T14:05:09-05:00).

The required approvals were set back to 0 at 14:20 EST (`updated_at` 2026-12-10T14:20:47-05:00), and were still 0
when #137 and #138 merged. The ruleset's history in Settings -> Rules shows each change.

When the rule is on, two settings of its pull-request rule differ from before 2026-12-10:

- `required_approving_review_count`: 0 -> 1
- `dismiss_stale_reviews_on_push`: false -> true

Everything else is unchanged:

- the three required CI checks, with branches up to date with `main`
- no force pushes and no deletions
- an empty bypass list: nobody, admins included, can skip review

What it means:

- An author can't approve their own PR, so every PR needs a teammate's approval. That includes Dependabot PRs and
  integration branches.
- Most past PRs are by one author, so the other two teammates are now the reviewers.
- It does not change past PRs.

## Changes on 2026-12-10

- **Merged:**
  - #126: the hosted project synced, with the Puffer Launch migration recorded and `draft-questions` v4.
  - #133: this file.
  - #134: issues #127-#132 linked from the roadmap, known issues and the defect log.
  - Each was brought up to date with `main` and passed all three CI checks before merging. These were the last
    PRs merged without review, before the rule was turned on.
- **Required review turned on:** see above.
- **#135 (D9), merged 14:21 EST without review:** the question-bank picker now closes after Add.
  - It includes a component test, `QuestionBankPicker.test.tsx`, that fails without the fix and passes with it.
  - Review was requested from **toddbalwinski** and **zakattak0**, but neither had reviewed when it was merged
    during the 14:20 gap.
- **Plan for the open teacher-role risk (#128 / D1):** a design comment on #128 compares an invite code from an
  existing teacher with an allowed list of school email domains. For each, it covers the database changes
  (`set_my_role`, a new table, RLS), the UI and the tests.
  - It recommends the invite code: K-12 districts often give students accounts on the teachers' domain, which
    defeats a domain check.
  - Implemented in #137 (below).
- **This update (#136)** was also merged during the 14:20 gap, without review.
- **#137, teacher invites (fixes #128, D1), merged 15:07 EST without review:**
  - A new teacher needs a one-time invite code from an existing teacher.
  - Database tests went from 409 to 434 checks, with a concurrent-use check; three deliberate breaks were caught.
  - Unit tests went from 461 to 468, and the smoke test from 100 to 103 steps.
  - The three hosted teacher accounts (the team) kept the role.
  - Todd and Zachary were asked to review; neither had when it was merged.
  - The Deploy database workflow applied its migration, `20261210000000_teacher_invites`, to the hosted project on
    its own: the first migration deployed automatically.
- **Automatic database deploys (#138):** the `SUPABASE_DB_URL` secret was set, and the workflow's first run
  connected and found nothing to apply (section 3). #138 was merged without review.
