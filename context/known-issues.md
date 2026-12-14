# Known issues, limits, and open decisions

## Limits (by design for now)

- **Timer and speed bonus are checked on the server** (`class-safety`): answers more than 5 s past the limit count
  as timed out and reported times can't be more than 2 s faster than the server saw. The start time still comes
  from the student's device (when the question appears), so a modified client could report a later start; and
  Reef Runner keeps its own game timing.
- **Duplicated games share questions.** Editing a shared question set changes every game that uses it
  (a new version is saved if it was ever played). The duplicate form says so.
- **Bank content is unreviewed by a teacher.** It is organised by Virginia SOL topics for grades 3-7 (`sol-bank`),
  but no educator has checked it against the standards, and there is no CCSS alignment.
- **Google sign-in only.** Many grade 3-5 classes lack student Google accounts (see open decisions; [#131](https://github.com/uva-cs4971-f26/orange-09/issues/131)).

## Unverified

- Hosted project (checked 2026-12-10): every migration on `main` is applied, through
  `20261207000002_puffer_launch_template` (recorded by hand on 2026-12-10; each applied with the MCP tool right after its PR merged;
  `20261206000006_question_bank_update` was too large for the tool, so its rows went in as three upsert batches and
  the version was recorded by hand: 1,049 rows, checksum identical to a local database built from the repo), and the
  history table records
  exactly the repo's migrations, each under its repo version (checked 2026-12-06: identical lists), so the Deploy
  database workflow can be turned on (see [deploy.md](deploy.md)). The stray `20261203000002_puffer_launch_template`
  record (from the unmerged `puffer-launch` branch) was deleted from the history on 2026-12-06. The hosted enum keeps
  the `puffer-launch` value (Postgres can't drop one), and one test game in class "TEST 1" uses it. Code without
  Puffer Launch lists and plays it as a Quiz (`playableTemplate()`); before 2026-12-07 it crashed the teacher
  dashboard and student home after sign-in. `puffer-launch` has its migration as
  `20261207000002_puffer_launch_template` with `add value if not exists`, so applying it there only records it.
  `koral-purge-old-data` runs daily at
  03:15 UTC; the functions' owner (`postgres`) may delete from `auth.users`; `draft-questions` v4 (Gemini, else Claude;
  deployed 2026-12-10) answers "not set up yet" until `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`) is set as a function secret.
  The multi-provider draft-questions (`ai-worksheet-drafts`) is not deployed yet; its migration
  `20261210000001_ai_drafts` is applied (2026-12-11). `20261211000000_draft_limits` (`worksheet-draft-jobs`) is
  applied on merge; deploy the function after it, since an older one never marks drafts finished and each draft would
  then block the teacher's next for 2 minutes. Gemini and Groq were tested with real keys from a laptop
  ([worksheet-import.md](worksheet-import.md)). Not yet
  exercised there with real accounts: renaming/flagging, deleting a student's data, and a failed draft being
  given back.

- `20261213000000_folders_archive_tours` and `20261213000001_admin` (`final-fixes`) are applied (2026-12-13), and View
  as a student works on the hosted project. `20261215000000_mixed_numbers` (`release-cleanup`) only replaces
  `answer_number()`; until it is applied, the server still grades "4 1/2" as 41/2 while the app's previews and the
  question editor read it as four and a half. `20261214000000_admin_play` (`view-as-play-and-camera`) is applied on merge;
  until it is, opening a game while viewing as a student says it couldn't open.
- View as covers the database only. Worksheet drafting (an edge function) and picture uploads (storage) still run as
  the admin, so drafting while viewing a teacher uses the admin's own allowance.

- The teacher and student screens against the real Supabase project got only a partial manual pass;
  the full flows were verified against a mock API and the SQL in a local Postgres. Not yet tried on the hosted
  project at all: the UI pass, the question builder, the new question types, the Quiz game, teacher insights and
  student profiles, CSV import/export, read-aloud, explanations, and practice from home.
- Arcade games on a phone held upright: the 4:3 canvas is about 200 px tall, so Fish Catch's 4 fish are small
  and overlap. A hint asks the player to turn the phone sideways (`phone-turn-hint`), where every game fits;
  the canvas itself doesn't change shape.
- Offline answers (`offline-answers`) retry for about 2 minutes, then fall back to "Oops, tap again". Checked
  with the mock and Playwright's offline mode, not on real school Wi-Fi. With a timer on, an answer that arrives
  more than 5 s past the limit still counts as timed out (the server's timing check can't tell a slow network
  from a slow student).
- Every game on a real school Chromebook ([#129](https://github.com/uva-cs4971-f26/orange-09/issues/129)). With 4x CPU throttling in headless Chrome all four hold 60 fps on the
  Canvas renderer, but on software WebGL (SwiftShader) Reef Runner averages about 47 fps (the others about 59).
  See [perf-baseline.md](perf-baseline.md). After A2, Target Shoot is closest to its 5% limit on WebGL.

## CI coverage

- CI covers unit tests, the database behavior tests, build, audit, and a browser smoke test against an in-memory
  Supabase (`npm run e2e`). Flows against the hosted project are still manual
  (checklist in [qa-evidence.md](qa-evidence.md)). Since 2026-12-10 migrations deploy automatically: the Deploy
  database workflow runs `supabase db push` when they reach `main`. No website hosting is configured yet (#127).
- `main` is protected by a GitHub ruleset (pull request required; one approving review from someone other than the
  author was required on 2026-12-10 from 14:05 to 14:20 EST and is off again (0 required); stale approvals dismissed
  on push; the `CI checks` job must pass (three jobs and "branch must be up to date" until 2026-12-11); no force
  pushes or deletions; empty bypass list). To land several PRs, merge them into one
  integration branch (merge, not rebase) so each original PR still shows as merged. Changing it is a repo-admin task: Settings -> Rules -> Rulesets -> Protect Main.

## Open bugs and risks (see archive/platform-plan.md, Phase 0)

- ~~**Any account can choose the teacher role**~~ fixed in `teacher-invites` ([#128](https://github.com/uva-cs4971-f26/orange-09/issues/128)): a new teacher needs a one-time
  invite code from an existing teacher (14 days, 10 open per teacher, wrong codes limited like class codes). The
  three hosted teacher accounts (the team) kept the role. The first teacher on a fresh project is made by hand
  ([deploy.md](deploy.md)).
- **The worksheet tool spends API credit**: any teacher account gets 20 drafts a day. Since `teacher-invites`, only
  invited accounts are teachers. Free providers go first and per-provider daily caps (`DRAFT_DAILY_CAPS`) keep each
  under its free quota; `ai_calls` shows what was used.
- **Free AI tiers may train on what they're sent.** The upload screen asks for blank worksheets; student-identifying
  material needs a paid tier ([privacy.md](privacy.md)).
- ~~**Grades are fixed at 3-5**~~ fixed in `grades-6-7` (#99): classes, the bank and saved questions accept 3-7
  (`GRADE_LEVELS`; checked 2026-12-07, no 3-5 limit left in code or the latest constraints).

## Code health

- **Reef World, next steps:** migrations are applied (2026-11-12), but the world hasn't been clicked through on the
  live project yet (`supabase/seed/fake-class.sql` fills a class with 25 fake students for that). Caps (8 per student, 5 per enrolled student, 40-200 per class) and the 23
  building prices are guesses to check with a real class. Frame rates were measured only on this machine's
  SwiftShader (56 fps at 4x throttle); check a real Chromebook. The world opens from a button; the 400 x 200 picture is still the default view and the no-WebGL
  fallback (`pictureToWorld`/`worldToPicture` in `reef.ts` convert, delete them with the picture). Name tags and
  pause reach students on their next page load. The perf harness can photograph the world:
  `?game=reef-world&show=id:level@plot&go=x,y&water=sunlit`.
- Question pictures live in the public-read `question-images` bucket: anyone with a picture's URL can see it, but
  file names are random UUIDs and can't be listed. The Storage policies (teachers upload only to their own folder)
  can't be tested on plain Postgres; verify them on the hosted project. If the SQL editor refuses to create
  policies on `storage.objects`, create the bucket (public, 2 MB, PNG/JPEG/GIF/WebP) and the two policies in
  Dashboard -> Storage instead.

- Routing needs the host to serve `index.html` for every path that isn't a file (SPA fallback). `vercel.json` and
  `public/_redirects` do this; another host needs its own rule, or a refresh on `/classes/...` is a 404.
- Classroom errors are in `client_errors`; check it after a class uses the app:
  `select created_at, user_id, message, url from public.client_errors order by created_at desc limit 50;`
- `play_answers`, `play_sessions` and `game_instances` are read in batches of 100 ids (`idBatches()` /
  `readInBatches()` in `paging.ts`), so a request URL stays short however many games or classes there are; the
  batches are merged back into the order one query would give (`known-issues` branch, 2026-12-07).

- Typed answers are lowercased by JavaScript (previews) and Postgres (real grading); they can differ for some
  non-ASCII letters. The server's grade is the one that counts. Left as is on purpose: matching them exactly would
  mean changing `answer_key()` in live grading (and depends on the database's collation) for a preview-only edge
  case.
- Typed answers earn a smaller speed bonus than taps, because typing is slower.

- **Four arcade games still share one core loop** (Target Shoot, Fish Catch, Bubble Pop, Boat Race: tap the object
  with the right answer), though each now has its own twist (game-design §3.2: faster fish, swaying targets,
  quicker bubbles, rivals that push back); Reef Runner, Pearl Drop, Angler Light and Reef Defense add movement or
  building. Rebuilding Boat Race and Target Shoot is planned (game-design §3.2, upgrade-plan chunk 7).

- Game scenes extend `QuestionScene` (`src/games/shared`); a new game only supplies visuals and hooks.
  A student's best play is the earliest one on ties in both Results (`pickPlays()`) and the leaderboard
  (`class_leaderboard()`), so both show the same play (Results used to take the most recent; changed 2026-12-07).
- The initial seed migration is generated; later bank changes must go in new migrations
  (`npm run bank:build -- <timestamp>`), never by editing the applied one.

## Open decisions

- **Do students need accounts?** A code + nickname join (Supabase anonymous auth) would change profiles,
  RLS, and the leaderboard. Decide before live mode.
- **Privacy / COPPA review** before real classroom use. Retention and deletion are built (see
  [privacy.md](privacy.md)), and a public `/privacy` page says what's kept; parental consent, a contact address and
  a school's review are still open.

## Lessons learned (avoid repeating)

- A runtime `import` of `phaser` in any module the app imports eagerly puts the whole engine (1.4 MB) in the
  main bundle. `EventBus.ts` did this until `code-fixes`; check `npm run build` for an `index-*.js` near 2 MB.
- Phaser removes a destroyed game's canvas one frame late; a replacement game can mis-measure input.
- plpgsql cannot parse `CASE ... THEN` inside an `IF` condition; compute into a variable first.
- A new enum value needs its own migration file.
- Check `origin/main`'s migrations before naming a new one: two branches picked the same timestamps twice
  (reef-runner had to rename to `20261029*`). Build function changes on the newest definitions.
- Scenes can be tapped the instant they spawn in tests; allow a few hundred ms before clicking.
- `get_game_for_play` used to remove only `answerIndex`; any new answer field would have leaked. It now copies an
  allow-list. Keep it that way: new question fields are hidden from students unless added on purpose.
- `submit_answer` returns a stored answer before validating a repeat, so a test of a bad answer must use a question
  not yet answered in that session.
- After `npm ci` or a dependency bump, restart the Vite dev server (`--force`); it can serve stale pre-bundled
  modules and render a blank page.
- `e2e/supabase-mock.ts` must mirror the server: it grades with `gradeAnswer()` and copies the same allow-list.

## Merged without CI (2026-12-11)

GitHub Actions stopped starting jobs at 06:03 UTC on 2026-12-11. The message said "recent account payments have
failed or your spending limit needs to be increased", meaning the course organization's Actions minutes or spending
limit ran out. The required checks couldn't run, so the team turned off the "Protect Main" ruleset to merge the last
PRs and turned it back on afterwards.

Each of these PRs was brought up to date with `main` and passed the full local suite before it merged: typecheck,
lint, format:check, unit tests, build, `test:db` on an empty Postgres, and the e2e smoke test:

- #151, the draft-questions edge function split. It also passed `deno check` and the Deno tests.
- #156, the structure report (docs only).
- #149 (Zak), the worksheet draft limits. Its migration `20261211000000_draft_limits.sql` passed `test:db`. Because
  the Deploy database workflow is an Action, it was applied to the hosted project by hand, recorded in the
  migration history.
- `context-cleanup`, this PR.

From this PR on, CI runs on pull requests and on `main` only, not on every branch push, which roughly halves the
minutes each PR uses.

### GitHub Actions budget (audit, 2026-12-11)

On 2026-12-11 the instructor wrote that this team and one other had used 98% of the class's monthly Actions budget
in 5 days. Every run since 2026-11-20, from the Actions API (billable minutes: each job rounded up to a minute;
155 runs that failed without starting, 0 minutes, were deleted and aren't counted):

|                                                           | Minutes         |
| --------------------------------------------------------- | --------------- |
| Total since 2026-11-20 (369 runs)                         | 1,896           |
| 2026-12-06 to 12-11 (231 CI runs)                         | 1,326           |
| CI on branch pushes that also had a PR run (duplicates)   | 741 (39%)       |
| CI on `main` after merges                                 | 350             |
| By job: smoke test / typecheck-lint-test-build / database | 867 / 645 / 352 |
| Dependabot updates + database deploys                     | 19 + 13         |

Before `ci-budget`, each push to a PR cost about 5.4 minutes (three jobs: 2.5 + 1.9 + 1.0 on average, each rounded
up). What drove it:

1. **Branch pushes ran CI twice**, once for the push and once for the PR: 39% of all minutes. Fixed in
   `context-cleanup` (CI runs on pull requests and on `main` only).
2. **"Require branches to be up to date"** in the ruleset: every merge sent every other open PR back through CI, so a
   chain of 9 PRs on 2026-12-11 paid for itself several times over (351 minutes that day). Turned off 2026-12-11.
3. **Many small PRs pushed often.** 68 PRs merged since 2026-11-20, several runs each.

Changes:

- Workflows (`ci-budget`):
  - **One CI job instead of three** (`CI checks`). Each job is billed rounded up to a whole minute and repeats
    checkout and `npm ci`, so three jobs cost about 5.4 minutes a run for 3.9 minutes of work; one job costs about 4.
    Cheap checks run first, the smoke test last. The ruleset requires `CI checks` instead of the three old names.
  - **Draft PRs skip CI**; marking one "Ready for review" runs it.
  - **Docs-only PRs** (only `context/` and `*.md`) pass after a check step, inside the same job. A separate job for
    this was tried first and dropped: its own minimum minute on every run cost more than it saved.
  - `timeout-minutes`; Actions pinned to commit SHAs; Dependabot monthly with one grouped PR per ecosystem; the
    database deploy only runs from `main`.
- Repo settings (2026-12-11): ruleset active without "up to date"; branches deleted on merge.
- Team rules: in `CLAUDE.md` (Commands).
- Deploys use no Actions minutes: the database deploy is about 1 minute per migration merge; the site builds on
  Vercel.

- Open Dependabot PRs (#119-#122, #140) closed 2026-12-11 rather than spending a CI run each; the monthly grouped
  PR brings the updates back.

Still open:

- The org owner should set budget alerts (75% and 90%).
- Disable the Copilot cloud agent workflow unless someone uses it (each session runs on Actions).
- Allow only GitHub-owned actions (Settings -> Actions -> General); the workflows use only `actions/checkout` and
  `actions/setup-node`.
