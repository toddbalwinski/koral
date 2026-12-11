# Koral

A game platform for upper-elementary and middle-school teachers (grades 3-7). Teachers build question sets (typed, or picked
from a built-in labelled question bank), turn them into games, and assign them to a class. Students
join with a class code and play. Answers are graded on the server, and teachers see results.

Stack: Vite, React 19, TypeScript, Phaser 4 (games, loaded on demand), Supabase (auth, Postgres, row level security).

## Getting started

Needs Node 22+ and a Supabase project with Google sign-in enabled.

```sh
npm install
cp .env.example .env.local   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Apply every file in `supabase/migrations/` to your project, in filename order (SQL editor, or
`npx supabase link` then `npx supabase db push`). Add `http://localhost:5173` to the project's
redirect URLs for Google sign-in.

## Scripts

| Command                | What it does                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------- |
| `npm run dev`          | Dev server                                                                                            |
| `npm run build`        | Typecheck and production build                                                                        |
| `npm run typecheck`    | TypeScript only                                                                                       |
| `npm run lint`         | ESLint                                                                                                |
| `npm run format:check` | Prettier check (`npm run format` fixes)                                                               |
| `npm test`             | Unit tests (Vitest), including question bank checks                                                   |
| `npm run test:db`      | Apply every migration to an empty Postgres and run the database behavior tests (needs `DATABASE_URL`) |
| `npm run bank:build`   | Regenerate question bank migrations from content                                                      |
| `npm run e2e`          | Browser smoke test: the built app against an in-memory Supabase in headless Chrome                    |
| `npm run perf`         | Frame rates per game in headless Chrome with 4x CPU throttling                                        |

CI (GitHub Actions) runs one job, **CI checks**, on pull requests (not drafts) and on `main`: typecheck, lint,
format, tests, build and a dependency audit; the database migrations and behavior tests (all migrations on a fresh
Postgres, then the tests in `supabase/tests`: grading, points, timeouts, practice plays, the leaderboard, and who
can read what) with the generated-types check; and the browser smoke test (`npm run e2e`). Docs-only PRs pass
without running them. Actions minutes are shared by the class: run `npm run verify` before pushing.

## Project layout

```
src/app/         React UI: pages, components, hooks
src/games/       Phaser games (one folder per template) and shared scene helpers
src/lib/         Supabase access, shared types, pure logic (and its tests)
supabase/        Migrations (schema, RLS, RPCs, seed data), tests, and the draft-questions edge function
e2e/             Browser smoke test and its in-memory Supabase mock
content/         Question bank content (see below)
scripts/         Question bank build, database test runner, perf harness, screenshot helpers
context/         Project notes: status, roadmap, backlog, and guidance for AI assistants
```

Layering rule: `src/games` and `src/lib` must not import from `src/app` (enforced by ESLint).

## How it fits together

- **Grading is server-side.** Students never receive answer keys. A play goes through the
  `start_play` -> `submit_answer` -> `finish_play` functions; teacher previews grade locally.
- **Games talk to React over an event bus.** A scene emits `answer`; React grades it and replies
  `answer-result`. See `src/games/EventBus.ts` and `src/games/shared/QuestionScene.ts`.
- **Question bank is data.** Labelled questions (grade, subject, topic) live in the `question_bank`
  table, seeded from `content/question-bank`. Teachers copy them into their own editable sets.

## Common changes

- **New game template:** add an enum value in its own migration, then `templates.ts`, `startGame.ts`,
  and a scene (copy the fish-catch scene as a starting point). More detail in `context/CLAUDE.md`.
- **New or edited bank questions:** edit `content/question-bank/*.mjs` (add to the END of a topic so
  ids stay stable), run `npm test`, then `npm run bank:build -- <timestamp>` and apply the generated migration.
- **Schema change:** write a new migration (never edit an applied one) and regenerate `src/lib/database.types.ts` with `npm run types:gen`.

## Workflow

`main` is protected: nothing is pushed to it directly. Work on a branch, push it, and open a pull request
(the template lists the checks). The CI checks must pass.
See `context/` for current status and the feature backlog.
