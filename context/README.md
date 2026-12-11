# Project context

Living notes for Koral. Read these before starting work; update them when you finish.

| Doc                                          | Read it to...                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [../PRODUCT.md](../PRODUCT.md)               | Know who Koral is for, its position, and its product principles (Impeccable reads it)                         |
| [../DESIGN.md](../DESIGN.md)                 | Follow the visual system: colours, type, shapes, components, named rules ("The Calm Harbour")                 |
| [CLAUDE.md](CLAUDE.md)                       | Learn the rules, commands, and recipes for changing the code (written for AI assistants, useful for everyone) |
| [status.md](status.md)                       | See what the product does today, by role                                                                      |
| [changelog.md](changelog.md)                 | See what has been built, in order, with branches and commits                                                  |
| [architecture.md](architecture.md)           | Understand how it fits together: data model, functions, game protocol, file map                               |
| [roadmap.md](roadmap.md)                     | Decide what to build next (prioritized: now, next, later)                                                     |
| [backlog.md](backlog.md)                     | Browse every feature idea, sized, with what it needs                                                          |
| [known-issues.md](known-issues.md)           | Know the limits, risks, unverified areas, and open decisions                                                  |
| [privacy.md](privacy.md)                     | What student data is kept, for how long, and how it is deleted                                                |
| [qa-evidence.md](qa-evidence.md)             | Find the evidence for each proposal user story, the open defects, and the manual checklist                    |
| [report-evidence.md](report-evidence.md)     | Evidence for the technical report's Software Engineering Practice section (2026-12-10)                        |
| [deploy.md](deploy.md)                       | Deploy the site (Vercel or Netlify) and configure Supabase Auth for it                                        |
| [perf-baseline.md](perf-baseline.md)         | Check frame rates per game before and after changing a scene (`npm run perf`)                                 |
| [authoring-script.md](authoring-script.md)   | Run the timed teacher usability test (10-question game in under 5 minutes)                                    |
| [game-design.md](game-design.md)             | Build game feel, stars, coins, goals, presets, the class reef, or cosmetics (the spec; cite its sections)     |
| [worksheet-import.md](worksheet-import.md)   | Understand the worksheet-to-questions tool (per-game drafting, several AI providers, deploy)                  |
| [code-structure.md](code-structure.md)       | See the structure refactor: plan, what each PR split, before/after numbers, leftovers                         |
| [demo.md](demo.md)                           | Demo the teacher and student side (`npm run demo`: no sign-in, shared across tabs, a 10-minute script)        |
| [reef-world-design.md](reef-world-design.md) | Understand the explorable reef world: districts, plots, buildings, avatars, the tour                          |

## Archive

Finished planning docs, kept because the changelog and the report cite them:
[archive/platform-plan.md](archive/platform-plan.md) (the 2026-11-04 strategy and Phase 0) and
[archive/upgrade-plan.md](archive/upgrade-plan.md) (the chunked plan from 2026-11-23).

## Keeping these up to date

When you finish a branch:

1. Add an entry to `changelog.md` (branch, commits, what changed, migrations).
2. Update `status.md` if the product's behavior changed.
3. Update `architecture.md` if tables, functions, or protocols changed.
4. Mark finished items in `backlog.md` (strike through and say which branch) and adjust `roadmap.md`.
5. Add anything you learned the hard way to `known-issues.md` or the rules in `CLAUDE.md`.

`CLAUDE.md` lives here so the notes stay together; the repo root has a symlink to it, so Claude Code loads it
automatically.
