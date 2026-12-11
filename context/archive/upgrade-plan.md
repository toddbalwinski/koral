# Upgrade plan (2026-11-12, updated 2026-12-06)

Done: chunks 1-3, chunk 6 (deployed; 6.7 left), 8.4, 8.5, and the code issues except P2. Open: chunk 7 (games),
chunk 8 (UI), P2 and 6.7. Pearl Drop and Angler Light (`new-games`) were built outside chunk 7 and already add
movement, so 7.3 and 7.5 should account for them.

From a review of the product through a teacher's and a student's eyes, compared with Kahoot, Blooket,
Gimkit, Quizizz/Wayground, Prodigy, IXL, Quizlet and Classcraft. Each chunk ships as its own PR, in order.

**Decided against for now:** short names on teachers' own views (classmates do see "First L." since
`student-privacy`); limiting who can become a teacher (no clients yet; revisit before schools); guest or nickname join
(Google sign-in only); a family view.

## Chunk 1: class safety and fairness (done, `class-safety`)

- [x] **Join code: refresh and lock (teacher-controlled, never automatic).** "New code" replaces the code after a
      confirmation (the old one stops working; teachers usually post the code once in Google Classroom, so it only
      changes when they choose). "Close joining" stops new students without changing the code; students see "This
      class isn't taking new students". New: `classes.join_locked`, `refresh_join_code(class)`, `join_class` checks.
- [x] **Server-side timer.** The server records when each answer arrives and refuses to trust a reported time that
      is impossibly fast or an answer that arrives long after the time limit (counts as timed out). Points use the
      server-checked time.
- [x] **Absent students don't hold back the class reef.** Unlocks average over students active in the last 14 days
      (a play, or joined recently), not every member. The reef shows "averaged over N active students".

## Chunk 2: close the teaching loop (done, `teaching-loop`)

- [x] **"Practice these" for a group.** From Results or Insights: pick the questions most students missed and the
      students who missed them, and assign them a short review game (Quiz) with a due date. Games can now be
      assigned to some students instead of the whole class.
- [x] **Accommodations per student**: extra time (x1.5 or x2), read-aloud always on, fewer choices (one wrong choice
      removed on the server). Set on the roster; applied in every game.
- [x] **Skills view (#6)**: questions carry a topic (bank questions already do); Insights and student profiles show
      accuracy per topic ("Fractions 62%").

## Chunk 3: learning that earns (student motivation) (done, `learning-rewards`)

- [x] **Daily review**: up to 5 questions the student missed before, spaced out (1, 3, 7, 14 days after a miss),
      earning a few coins each, so there is always something worth doing and the reef keeps growing.
- [x] **Streaks and badges (#22)**: days in a row with a review or a play; a first set of badges for effort and mastery.
- [x] **Class reef goal**: the teacher sets a goal ("3 stars average by Friday: extra recess") with a progress bar on
      student home. **Cheers** on classmates' buildings (one per building per day, no chat).

## Who builds what: Opus or Sonnet

Each task below is tagged **[Opus]** or **[Sonnet]**.

- **[Opus]**: design calls, anything touching grading, points, coins, RLS, migrations or secrets, a new
  game loop that has to be invented, and the AI prompt and output schema. Small mistakes here are expensive
  or hard to spot.
- **[Sonnet]**: work with a clear spec that follows a pattern already in the repo (CLAUDE.md recipes,
  `fish-catch` as the smallest scene, `QuestionImport` for import UI), CSS and layout, copy, tests, docs.
- Rule of thumb: Opus writes the spec or the risky core, Sonnet fills in the rest. If a Sonnet task turns out to
  need a migration or a new rule in `submit_answer()`, give it back to Opus.

## Chunk 6: worksheet (PDF / photo) to quiz (replaces chunk 5; the headline promise, #3)

Built in `worksheet-import` and deployed to the hosted project (it needs the `ANTHROPIC_API_KEY` secret); what changed from the plan below is in
[worksheet-import.md](../worksheet-import.md): no Storage bucket, and the browser reuses `importQuestions()`
instead of a shared validator. 6.7 (the prompt eval) is left.

Planned flow (as built, the file goes inline instead of to a Storage bucket): the teacher picks a PDF or photo (or pastes text) -> the browser uploads it to a private `worksheets`
Storage bucket and calls the `draft-questions` edge function -> the function checks the caller is a teacher,
sends the file to Claude (PDF as a `document` block, photo as an `image` block) with a JSON schema for questions ->
it validates the reply with the same rules as `parseQuestionSet()` and returns drafts -> the drafts load into the
builder as unsaved questions, flagged "Check this one", and the teacher edits and saves as usual. Nothing goes to
students without a teacher saving it.

- [x] **6.1 Decide and spec** [Opus]: question types to ask for (start with multiple choice, true/false,
      word-bank blank, typed number; skip order/match), grade-level prompt, how many questions (default 10, max
      30), what to do with answer keys on the page (use them when present, otherwise solve and flag for review),
      limits (10 MB, 20 pages, 20 drafts per teacher per day), model (`claude-opus-5-5`, structured output via
      `output_config.format`, refusal handled as "We couldn't read this worksheet"). Write it in
      `context/worksheet-import.md`.
- [x] **6.2 Storage and table** [Opus]: migration for a private `worksheets` bucket (teacher writes only to
      their own folder, PDF/PNG/JPEG/WebP), a `worksheet_drafts` usage row per call (teacher, worksheet, model,
      tokens, created_at) for the daily limit and cost tracking, RLS, behavior tests.
- [x] **6.3 Edge function `draft-questions`** [Opus]: Deno, `npm:@anthropic-ai/sdk`, key from the
      `ANTHROPIC_API_KEY` function secret (never `VITE_*`). Verify the JWT and the teacher role, enforce the
      daily limit, download the file with the service role, call Claude, validate and drop invalid questions,
      return `{ questions, skipped, notes }`. Record usage. Handle `stop_reason: refusal` and `max_tokens`.
- [x] **6.4 Shared validator** [Sonnet]: make the `QuestionSet` checks importable from the edge function (pure
      module, no Supabase import) and add unit tests with a few hand-written model replies (good, partly bad, empty).
- [x] **6.5 Builder UI** [Sonnet]: "From a worksheet" beside "Import from a spreadsheet": file picker plus drag
      and drop, page count and size check before upload, a progress state ("Reading your worksheet... about 20
      seconds"), errors in plain words, the drafts land in the sidebar with a "Check" badge until opened. Paste
      text uses the same function without a file.
- [x] **6.6 Mock and e2e** [Sonnet]: teach `e2e/supabase-mock.ts` the function (canned reply) and add a smoke
      step: upload a sample PDF, see drafts, save.
- [ ] **6.7 Prompt eval** [Opus]: 10 real grade 3-5 worksheets (math, reading, science; clean PDF, scanned PDF,
      handwritten key) with expected questions; a script that runs them and reports valid / correct-answer /
      needs-edit rates. Re-run when the prompt or model changes.
- [x] **6.8 Docs** [Sonnet]: deploy steps (`supabase functions deploy draft-questions`, `supabase secrets set
ANTHROPIC_API_KEY=...`), architecture, status, changelog.

Blocker to settle first: **P2, who may be a teacher.** Any account can pick the teacher role, and with this
tool that means any Google account can spend the project's API credit. The daily limit caps the damage; an
invite code or email-domain check closes it.

## Chunk 7: make the games more interesting

What was wrong (2026-11-22): four of the five arcade games (Target Shoot, Fish Catch, Bubble Pop, Boat Race) are the
same loop with a different skin: a question appears, tap the object with the right answer, effects play, next
question. There is no decision to make besides the answer, no build-up within a round, and a round played
twice looks the same. Reef Runner is the only one with movement and risk (lanes, lives, endless). The juice kit,
stars, coins and the reef are strong; the minute-to-minute play is the weak part. All art is drawn in code
(no image assets), which is fine but limits variety.

Keep the rules that matter: the server grades and scores, scenes never see answers, reduced motion is
respected, and anything that changes points or coins goes through `submit_answer()` / `finish_play()`.

- [x] **7.1 Game-feel spec v2** (DONE 2026-12-06: game-design §3.1-3.2) [Opus]: add a section to `game-design.md` for (a) a per-game twist so each game
      plays differently, (b) stages inside a round, (c) power-ups. Decide which effects are visual only and which
      need the server (anything that changes points does). Set fps budgets.
- [x] **7.2 Stages inside a round** (DONE 2026-12-06: stage notices in `QuestionScene`, twists get busier per stage; no separate stage card screen) [Opus for the base, Sonnet per game]: split a round into three stages in
      `QuestionScene` (e.g. questions 1-4, 5-8, 9-10) with a short stage card between them, a faster or busier
      scene each stage, and a "big question" at the end with its own build-up. Pure pacing helper with tests
      (like `pacing.ts`), no server change.
- [x] **7.3 A real twist per game** (DONE 2026-12-06, `game-twists`; game-design §3.2. Not built: bullseye, ghost, escaping bubble) [Sonnet, one PR per game, following 7.1]:
      Fish Catch: fish speed up with the streak and a wrong tap scatters the school for a moment.
      Bubble Pop: bubbles drift up and the right one escapes off the top if you wait too long (visual only;
      the timer still decides timeouts). Target Shoot: targets move in later stages, and a bullseye zone on the
      right target gives a bigger effect. Boat Race: race a ghost of your own best run, and rival boats react
      to your streak.
- [x] **7.4 Power-ups** (DONE 2026-12-06: Big questions, shield, slow-mo: #91, #95) [Opus]: every 3 right answers in a row, pick one of two: shield (the next wrong answer
      doesn't break the streak), slow-mo (more time on the next question, capped and checked on the server),
      or double effects. The streak and time ones need `submit_answer()` support and a migration; design
      them first, then build.
- [x] **7.5 A new game with a real loop: Reef Defense** (DONE 2026-12-06: #93) [Opus]: tower defense between questions. Right
      answers earn coral; spend it to place defenders on a path while sea urchins drift in; a wave starts after
      each question. Gives students a choice to make, not just an answer to tap. Follow the new-template recipe
      in CLAUDE.md; pure wave rules in a tested helper (like `race.ts`). Backlog #12.
- [x] **7.6 Typed answers in arcade games** (DONE 2026-12-06: #92) [Opus]: the HTML answer panel over the canvas (roadmap 5, §2c),
      so typed-word and number questions stop forcing the Quiz template.
- [x] **7.7 Sound** (DONE 2026-12-06: #89) [Sonnet]: a short music loop per game (Web Audio, like `sound.ts`), a volume control, and a
      tick for the last 3 seconds of the timer (backlog 9, 13). Off with mute.
- [x] **7.8 Check** (DONE 2026-12-06: perf-baseline) [Sonnet]: `npm run perf` for every changed scene (stay within 5% of
      `perf-baseline.md`), reduced-motion pass, smoke test still green.

## Chunk 8: a better-looking, easier UI

The `cleanup-and-polish` pass removed emoji, gradients and the violet accent and left 10 taste-skill WARNs. The
next step is to look at every screen as a student (age 8-10, often a Chromebook) and as a busy teacher.

- [x] **8.1 Screenshot audit** (DONE 2026-12-06: #94) [Sonnet] (started in `ui-upgrade`: student home, teacher class page, Quiz): run the app with `?demo` (teacher, Ana, newcomer), screenshot every
      screen at 1366x768 (Chromebook) and 390x844 (phone), and list problems per screen in
      `context/ui-audit.md`: crowded layouts, small tap targets, too much text for kids, missing empty and loading
      states, inconsistent buttons.
- [x] **8.2 Student home and end screen for kids** (DONE 2026-12-06, `kids-home`: Play next card, streak dots, reef unlock bar, practice list folds) [Opus for the design, Sonnet to build]: one big "Play next"
      card, larger game covers, less text, the streak and reef goal as pictures rather than sentences; the
      end-of-level card celebrates first and lists what to practice second.
- [ ] **8.3 Teacher class page and question builder** [Sonnet]: fix what 8.1 finds; the builder
      (`QuestionBuilder.tsx`, 865 lines) should be split into smaller components while doing it.
- [x] **8.4 Reading and contrast options** (was chunk 4) [Sonnet]: dyslexia-friendly font and high-contrast
      mode, remembered per device, applied through the CSS variables in `base.css :root`.
- [x] **8.5 Split `app.css`** [Sonnet]: 4,093 lines in one file; split by area (teacher, student, reef,
      builder) with the tokens kept in one place. No visual change; compare screenshots before and after.
- [x] **8.6 Mobile and tablet pass** (DONE 2026-12-06: `phone-hint`, a turn-sideways hint; the canvas stays 4:3) [Sonnet]: backlog #46, Fish Catch with 4 choices on a small phone
      (known-issues).

## Code issues to fix (found 2026-11-22)

Checks are green on `cleanup-and-polish` (typecheck, lint, 303 unit tests). These are the problems:

- [x] **Merge the open PRs first** [Sonnet]: #51 (`learning-rewards`) and #52 (`cleanup-and-polish`, stacked on
      #51) are open, plus Dependabot #53. New work should start from a `main` that has them.
- [ ] **P2: who may be a teacher** [Opus]: any account can become a teacher and read the bank's answer keys;
      with chunk 6 it can also spend API credit. Needed before the worksheet tool goes live.
- [x] **Quiz downloads Phaser** [Sonnet]: `GamePlayer.tsx` imports `PhaserGame` directly; lazy-load it so the
      Quiz template doesn't pull the Phaser chunk.
- [x] **Reef World restarts too easily** [Opus]: any change to `ReefWorldData` other than `live` restarts the
      world (changing your fish sends you back to Home). Move the fish into the live channel.
- [x] **Flaky Wi-Fi** (was chunk 4) [Opus]: answers wait in a queue on the device and retry until the server
      has them, instead of "Oops, tap again". Touches the answer protocol and must not double-submit.
- [x] **`CLAUDE.md` is not auto-loaded** [Sonnet]: it lives in `context/`; add a root `CLAUDE.md` symlink so
      Claude Code reads the rules every session.
- [x] **Docs drift** [Sonnet]: `status.md` says "main as of 2026-11-10"; the bank count is 651 there and 588 in the backlog.
- Still open from before: the live click-through on the hosted project, the migration-history baseline, hosting,
  and a real Chromebook fps check (see roadmap "Next session").

## Later

- **Live hosted mode** (#39): a projector screen, everyone playing the same question together, teacher-paced.
- **Adaptive difficulty**: questions get easier or harder per student.
- **Google Classroom roster import** and co-teachers (#35-36). **Spanish** interface and read-aloud.
