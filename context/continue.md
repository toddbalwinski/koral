# Continue here (handoff, 2026-12-02)

Work from the "level up the platform" request. Delete this file once everything below is merged.

## Open PRs (each off `main` unless noted)

| PR         | Branch                                                    | What                                                                                                               | Before merging                                                                                                                                |
| ---------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| #70        | `csp-reading`                                             | CSP header (vercel.json + public/_headers), bundled fonts, OpenDyslexic + strong colours in games                  | —                                                                                                                                             |
| #71        | `abuse-limits`                                            | join_class wrong-code limit, client_errors cap, draft-questions error handling + refund                            | Apply migration `20261202000000` to hosted Supabase; redeploy `draft-questions`; set `SUPABASE_SERVICE_ROLE_KEY` is available to the function |
| #72        | `student-privacy`                                         | Teachers rename/flag/remove/delete student data; short classmate names; account deletion; data retention (pg_cron) | Apply migration `20261202000001` to hosted Supabase                                                                                           |
| #73        | `perf-health`                                             | Lazy pages per visitor (main bundle 664 → 451 kB); builder helpers moved to lib with tests                         | —                                                                                                                                             |
| not opened | `new-games` (stacked on `csp-reading`, uses `gameFont()`) | Two new games: **Pearl Drop** and **Angler Light**                                                                 | See below                                                                                                                                     |

Merge order: #70 first (new-games depends on it), then the rest; each must be up to date with main (ruleset).
Migration timestamps: #71 = …000000, #72 = …000001, new-games = …000002 and …000003.

## new-games: where it stopped

Done (committed, pushed, all checks green: typecheck, lint, format, 342 unit tests, `npm run test:db`):

- `src/games/pearl-drop/` — `pearls.ts` (rules, tested) + `PearlDropScene.ts`. Pearls sink per column at staggered
  speeds; slide the clam (←/→, drag, tap column) under the right one; ↑/Space/tap clam grabs now. An idle clam
  never answers (`armed`). Missed pearls float back up. Reduced motion: pearls hang still mid-water.
- `src/games/angler-light/` — `angler.ts` (rules, tested) + `AnglerLightScene.ts`. Dark sea; fish are dimmed (always
  readable) until the angler's lure lights them; tap a fish, or steer (arrows/drag) and press Space.
- Registered everywhere: enum migrations (one value per file), `database.types.ts`, `templates.ts`, `startGame.ts`,
  `GameCover.tsx` covers, perf `GAMES`, behaviors.sql enum assert, juice/gamePresets/GameSetupFields tests,
  landing copy "seven arcade games", status.md.

Still to do:

1. **Play both in a browser** (not yet seen running). Perf harness can boot one: `npm run perf -- pearl-drop`
   (`scripts/perf/main.ts`, `?game=pearl-drop&manual=1` for hand checks). Check: layout, the clam/lure input,
   timeout path (chosenIndex -1), retry after failed save, reduced motion (`REDUCED=1`), OpenDyslexic + strong colours.
   Note: the perf auto-answerer emits answers itself; Pearl Drop/Angler Light only submit on player input, so check
   `answered` in the perf output is non-zero, or the harness may need to answer via keys 1–4.
2. Run `npm run perf` for both and add rows to `context/perf-baseline.md`.
3. Update `context/changelog.md`, `architecture.md` (games list + migrations table), `roadmap.md`/`backlog.md`.
4. Open the PR (template checklist); after merge, apply the two enum migrations to hosted Supabase.

## Other leftovers from the request

- Split `app.css` (~4,250 lines) after #70/#72 merge: contiguous section ranges, imported in the same order.
- Make the e2e job a required check: repo Settings → Rules → Rulesets → main (admin, manual).
- draft-questions still uses `claude-opus-5-5`; switching to a cheaper model is the user's call.
