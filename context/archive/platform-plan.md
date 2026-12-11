# Platform plan: from a grade 3-5 game app to a grade 3-10 teaching platform

Written 2026-11-04 from a full pass over the code, schema, and these notes (status checked 2026-12-06: of
Phase 0 only P2 is open; accommodations, mastery-by-skill, the progress page, spaced review and AI import are
built, see [roadmap.md](../roadmap.md)). [backlog.md](../backlog.md) lists
features one by one; this doc is the strategy above it: what blocks growth, in what order to build, and
which decisions come first. Backlog numbers are `#n`; new items here are `P1`, `P2`, ... Update this doc
when a phase lands or a decision is made.

## Where we are

Koral already does the core loop well: teachers build question sets (or pull from a 588-question bank),
assign one of four games, and see per-question results; grading is server-side, answer keys never reach
students, and CI covers both the app and the database. What it is not yet: a platform a school could adopt
for a whole year, or that a grade 8 class would take seriously. The gaps fall into four groups below.

## 1. Fix first (small, real problems found in the pass)

- ~~**P1. Unpaged play-session query silently drops data**~~ DONE (`phase-0`, paged with `allPages()`). `listPlaySessions()` in
  `src/lib/games.ts` has no `.range()`, so it stops at Supabase's default 1000-row limit. `ClassDetail`
  loads every finished play of every game in a class: 25 students x 10 games x 4 replays passes 1000 in one
  semester, and the oldest plays (newest-first order) vanish from teacher stats without an error. Page it
  like `results.ts` does, or better, aggregate per student/game in an RPC so the browser gets summaries.
- **P2. Anyone can become a teacher** (M, needs DB). `RoleChoicePage` lets every new account pick
  "I'm a teacher", and `set_my_role` accepts it. A student can then make classes and read the question
  bank, which contains answer keys. Fine for a pilot; not for real schools. Options: allowlist teacher
  email domains, teacher invite codes, or (later) roles assigned by a school admin (P20). Also add a way
  to fix a wrong role choice (today it is permanent).
- ~~**P3. No URLs**~~ DONE (`phase-0`, small history-API router). The app switches screens with React state only: the back button leaves the
  app, refresh loses your place, and a teacher cannot share a link to a game or results page. Add a
  router before the screen count grows (React Router or TanStack Router; both are small).
- ~~**P4. Hosted database has no migration history**~~ DONE: history recorded on the hosted project 2026-11-10
  (`scripts/baseline-migrations.mjs`), so `supabase db push` works. Still open: a staging project and a deploy
  step (#41 follow-up).
- ~~**P5. Error monitoring**~~ DONE (`phase-0`, a `client_errors` table, not a third party). Today a failure in a classroom is invisible unless a teacher reports it.

## 2. Scaling the grade range (3-5 -> 3-10)

Grades 3-5 are hardcoded in about eight places, but the number is the easy part. The real limits are the
content model and the way games show text.

### 2a. Widen the grade range (S, needs DB)

| Where                                     | Today                                 |
| ----------------------------------------- | ------------------------------------- |
| `src/lib/types.ts`                        | `GradeLevel = 3 \| 4 \| 5`            |
| `src/lib/questionSet.ts`                  | `GRADES = [3, 4, 5]`                  |
| `classes.grade_level`, `question_bank`    | `check (grade_level between 3 and 5)` |
| `NewClassForm`, `QuestionSetEditor`, bank | hand-written `<option>` lists         |

Do it once: one `GRADES` constant (K-12, so this never comes back) that every dropdown maps over, one
migration widening both checks to `between 0 and 12`. Show only the grades we have content for in the bank.

### 2b. Content model v2 (L, needs DB) - the main unlock

Partly done (`question-types`, `order-match`, `question-images`): a per-question `type` (kept `version: 1`; no type = multiple choice) with word-bank and typed blanks, numbers, pick-all, ordering and matching, graded by type in `submit_answer()`, plus a picture per question. Passages are still open.

`QuestionSet` is `version: 1`: multiple choice only, 200-character prompts, 60-character choices, no media.
Upper grades need:

- **Shared passages / stimuli**: reading comprehension, data tables, primary sources, lab setups. A set
  gets `stimuli[]` (text, image, table) and questions point at one. Prompt limit ~500, passage ~4000.
- **More question types** (#4): multi-select, numeric (with tolerance and units), short text
  (normalised compare), ordering, matching, fill-in-the-blank. Make `questions` a tagged union on `type`.
  `submit_answer` grades by type on the server; answers stay hidden exactly as today.
- **Math and science notation**: fractions, exponents, roots, equations, chemical formulas. Store LaTeX
  between delimiters and render with KaTeX (small, no server). Essential from grade 6.
- **Images** (#2), **explanations** (#7), **difficulty / points** (#8), **standards tags** (#37).

Keep v1 sets valid: `parseQuestionSet()` upgrades v1 to v2 on read, and grading keeps the original
choice index rules. Bump `version` and add behavior tests for each new type.

### 2c. Show questions in HTML, not the canvas (M, no DB) - the architectural change

Every scene draws the prompt and choices as Phaser text on a fixed 800x600 canvas (prompt at 46px,
wrapped at 660px). That works for "7 x 8 = ?" and fails for a paragraph, a table, an equation, an image,
or a screen reader. Split the job:

- React renders the question (prompt, stimulus, KaTeX, images, read-aloud button) in an HTML panel above
  or beside the canvas, with real accessibility.
- The scene keeps the action: lanes, targets, fish, boats map to choice _slots_ (A/B/C/D) instead of
  rendering choice text, so long or formatted answers still fit.
- Non-choice types (numeric, short text, ordering) are answered in the HTML panel; the game treats the
  submit like a tap.

This is the change that lets every existing game serve grade 10 content.

### 2d. Age-appropriate presentation (M)

Grade 8-10 students will not play a cartoon turtle game on its own. Add:

- **Classic quiz mode** (new template, HTML only, no Phaser): clean, fast, accessible, good on Chromebooks,
  the right default for long text. Doubles as the accessible fallback for every game.
- **Study modes** (#23): flashcards and "learn" mode; these matter more as students get older.
- **Theme by grade band**: the class's grade picks tone and copy ("Great job!" vs "Correct"), and which
  templates the teacher sees first. Keep the ocean identity; tone it down for 6-10.
- Leaderboards default off for younger grades; shortened names everywhere (already done).

### 2e. Classes for middle and high school (M, needs DB)

From grade 6, one teacher teaches one subject to several sections. Add a `subject` and `section` (period)
to classes, **assign one game to many classes at once** (today: duplicate per class), and archive classes
at year end (#34).

### 2f. Question bank for grades 6-10 (L, content)

The `.mjs` source files work for 588 questions; they will not scale to tens of thousands across algebra,
geometry, biology, chemistry, ELA, and history. Move to: a bank schema with v2 questions, standards
(CCSS, NGSS, state, e.g. Virginia SOL), difficulty, and review status; an admin/reviewer UI;
generators kept for computed math. AI drafting (#3) plus teacher review is the realistic way to fill it.

## 3. Becoming a full teaching platform

Ordered by how much a school would care.

| #   | Feature                                                                                                                                                                                                     | Size | Notes                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ---------------------------------------------- |
| P10 | **Student accommodations**: per-student extended time / no timer, read-aloud (#26), reduced motion, larger text. IEP/504 plans make this a requirement, not a nicety.                                       | M    | Needs DB (per-student settings)                |
| P11 | **Assignment controls**: open/close window (#11), attempts and late policy (#10), assign to multiple classes or to specific students (small-group intervention).                                            | M    | Needs DB                                       |
| P12 | **Mastery reports**: by standard and skill, item analysis (which wrong answer was picked: distractor analysis), class dashboard (#32), per-student drill-down (#30), CSV export (#29).                      | L    | Needs standards tags (2b)                      |
| P13 | **Student progress page** (#22) and spaced review of missed questions (#24, #25).                                                                                                                           | M    |                                                |
| P14 | **Accessibility to WCAG 2.1 AA** (#27). US public schools are under the ADA Title II web rule (WCAG 2.1 AA; first deadlines in 2026; verify current dates). Canvas games need the HTML question panel (2c). | M-L  | Audit with axe + a screen reader               |
| P15 | **Sign-in for every age** (#28): grades 3-5 often have no Google account: teacher-created roster accounts with class code + picture or PIN login. Grades 6-10: Google/Microsoft, Clever/ClassLink SSO.      | L    | Decide with P20                                |
| P16 | **Gradebook / LMS sync**: Google Classroom (#36), and LTI 1.3 for Canvas/Schoology (common in high school).                                                                                                 | L    |                                                |
| P17 | **Live hosted mode** (#39) and rewards/progression (#16-21).                                                                                                                                                | L    | Engagement; strongest for 3-5                  |
| P18 | **Worksheet/AI import** (#3) and CSV/paste import (#1).                                                                                                                                                     | M-L  | Biggest teacher time saver                     |
| P19 | **Spanish and other languages** (#47).                                                                                                                                                                      | M    | UI strings first, then content                 |
| P20 | **Schools and admins**: `schools` table, school admin role (verifies teachers, sees all classes), co-teachers (#35), data-sharing agreements.                                                               | L    | Required for district adoption; also solves P2 |

## 4. Technical scaling

- **Server-side question timing** (#51): needed before speed points count for anything (and for live mode).
- **Summaries in the database, not the browser**: results and home screens fetch raw rows and compute in
  React. Move per-student/per-game summaries into RPCs or views (also fixes P1). Add an index on
  `play_sessions (game_instance_id, student_id, completed_at)` when results move server-side.
- **Generated types** (#53) once the schema grows with v2 content.
- **Per-template code splitting** (#44): the game chunk is 1.4 MB; load only the chosen scene.
- **E2E tests in CI** (#41), **rate limits** on `join_class` and play RPCs (#45), **staging + deploy
  pipeline** (P4).
- **Privacy** (#48): FERPA for every grade; COPPA for under-13s (grades 3-7). Data minimisation
  (profiles store the full Google name today), retention and deletion, a privacy policy, and signed data
  agreements with districts. Do this before any real classroom, and before adding AI features that send
  student data anywhere.

## Suggested order

1. **Phase 0 - hardening (1-2 weeks):** P1, P2 (allowlist or invite code), P3, P4, P5, CSV export (#29).
2. **Phase 1 - grade range foundation (3-4 weeks):** 2a grade range, 2c HTML question panel, classic quiz
   template, KaTeX, explanations. Everything after this builds on it.
3. **Phase 2 - content v2 (3-4 weeks):** passages, numeric and multi-select first, images, standards tags,
   grade 6-8 math and ELA bank seed.
4. **Phase 3 - classroom platform (4-6 weeks):** accommodations (P10), assignment controls (P11), mastery
   reports (P12), progress page (P13), accessibility audit (P14).
5. **Phase 4 - schools (ongoing):** sign-in for every age (P15), schools/admins (P20), LMS sync (P16),
   privacy review, then live mode and rewards (P17).

## Decisions needed (owner: team)

1. **Teacher verification**: email domain allowlist, invite codes, or school admins? (P2, P20)
2. **Student sign-in for grades 3-5**: roster accounts with PIN/picture login, anonymous nickname join, or
   Clever? Changes profiles, RLS, and the leaderboard. (#28, P15)
3. **Content v2 shape**: agree on the question-type union and stimulus model before any scene work.
4. **Which standards first**: CCSS + NGSS, or Virginia SOL for a local pilot?
5. **AI provider and data policy** for import and bank drafting (edge-function secret only).
