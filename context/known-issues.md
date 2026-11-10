# Known issues, limits, and open decisions

## Limits (by design for now)

- **Timer and speed bonus are client-trusted.** The browser measures time and reports `elapsed_ms`;
  the server only clamps it. The timer pauses if the tab is backgrounded. Fine for a classroom,
  not cheat-proof. Fix: server-side question start times and late-answer rejection.
- **Duplicated games share questions.** Editing a shared question set changes every game that uses it
  (a new version is saved if it was ever played). The duplicate form says so.
- **Bank content is unreviewed by a teacher** and not aligned to a specific standard (SOL / CCSS).
- **Google sign-in only.** Many grade 3-5 classes lack student Google accounts (see open decisions).

## Unverified

- The teacher and student screens against the real Supabase project got only a partial manual pass;
  the full flows were verified against a mock API and the SQL in a local Postgres.
- Fish Catch with 4 choices on small phone screens.
- Behavior on slow or offline networks beyond the retry path ("Oops, tap again").
- Every game on a real school Chromebook. With 4x CPU throttling in headless Chrome all four hold 60 fps on the
  Canvas renderer, but on software WebGL (SwiftShader) Reef Runner averages about 47 fps (the others about 59).
  See [perf-baseline.md](perf-baseline.md). After A2, Target Shoot is closest to its 5% limit on WebGL.
- The hosted Supabase project has no migration history table (`supabase_migrations.schema_migrations`):
  migrations were pasted into the SQL editor, so `supabase db push` would try to re-run all of them.

## CI coverage

- CI covers unit tests, the database behavior tests, build, audit, and a browser smoke test against an in-memory
  Supabase (`npm run e2e`, not a required check). Flows against the hosted project are still manual
  (checklist in [qa-evidence.md](qa-evidence.md)). There is no deployment step yet: migrations are applied by hand
  and no hosting is configured.
- `main` is protected by a GitHub ruleset (pull request required, both CI jobs must pass, no force pushes or
  deletions, empty bypass list). Changing it is a repo-admin task: Settings -> Rules -> Rulesets -> Protect Main.

## Open bugs and risks (see platform-plan.md, Phase 0)

- **Teacher stats can silently lose plays.** `listPlaySessions()` (`src/lib/games.ts`) has no paging, so
  Supabase's default 1000-row limit cuts off the oldest finished plays in `ClassDetail` with no error (P1).
- **Any account can choose the teacher role** and then read the question bank's answer keys (P2).
- **Grades are fixed at 3-5** in types, validation, two DB checks, and three dropdowns (platform-plan 2a).

## Code health

- Game scenes extend `QuestionScene` (`src/games/shared`); a new game only supplies visuals and hooks.
  Tie-break rule differs slightly: Results prefer the most recent play on ties, the leaderboard the earliest.
- `database.types.ts` is edited by hand to match migrations; regenerate with the Supabase CLI if it drifts.
- The initial seed migration is generated; later bank changes must go in new migrations
  (`npm run bank:build -- <timestamp>`), never by editing the applied one.

## Open decisions

- **Do students need accounts?** A code + nickname join (Supabase anonymous auth) would change profiles,
  RLS, and the leaderboard. Decide before live mode.
- **Privacy / COPPA review** before real classroom use: data retention, parental consent, deletion.
- **Which AI provider** (if any) for worksheet import; the key must live in an edge function secret.

## Lessons learned (avoid repeating)

- Phaser removes a destroyed game's canvas one frame late; a replacement game can mis-measure input.
- plpgsql cannot parse `CASE ... THEN` inside an `IF` condition; compute into a variable first.
- A new enum value needs its own migration file.
- Check `origin/main`'s migrations before naming a new one: two branches picked the same timestamps twice
  (reef-runner had to rename to `20261029*`). Build function changes on the newest definitions.
- Scenes can be tapped the instant they spawn in tests; allow a few hundred ms before clicking.
