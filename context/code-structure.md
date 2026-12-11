# Code structure

Goal: smaller files and functions with one job each, **without changing behaviour** (all existing tests pass
unchanged; new tests only for extracted pieces). Measured on `main` at the merge of #139, 2026-12-10.

## Baseline (before)

| Measure                                                                                   | Count                               |
| ----------------------------------------------------------------------------------------- | ----------------------------------- |
| Source files over 300 lines (`src/`, `supabase/functions/`; no tests, no generated types) | 33 (32 when re-measured, see After) |
| Largest file                                                                              | `ReefRunnerScene.ts`, 1,340 lines   |
| Functions over 50 lines (React components count as functions)                             | 124                                 |
| Longest function                                                                          | `QuestionBuilder` (component), 657  |
| Functions nested more than 3 deep                                                         | 6                                   |

Measured with the TypeScript compiler API (script kept outside the repo); nesting counts `if`/loops/`switch`/`try`,
with `else if` not adding a level.

## Plan, in order (value vs risk)

Each row is one PR. "Risk" is the chance of a behaviour change slipping through, given the tests that cover it.

| #   | File (lines now)                                                                                               | Planned pieces                                                                                                                                                                                                | Risk                                  |
| --- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 1   | `lib/questionSet.ts` (527)                                                                                     | `questionIssues` (133 lines) split into one checker per question type (`choiceIssues`, `textAnswerIssues`, `orderIssues`, `matchIssues`...) in `questionChecks.ts`; `cleanQuestion` / `playableQuestion` stay | Low: pure, heavily unit-tested        |
| 2   | `teacher/StudentsPanel.tsx` (541)                                                                              | `gradebookRows` -> `lib/gradebook.ts` (+ test); `SupportsEditor`, `NameEditor` -> own files; panel keeps layout                                                                                               | Low                                   |
| 3   | `pages/StudentHome.tsx` (714)                                                                                  | `JoinClassForm`, `NewNameCard` -> own files; `useStudentHome` hook (18 `useState`, loading); `ClassShelf`, `ReviewCard`, `HomeSide` section components. All 4 `data-tour` kept                                | Low-medium: smoke test walks its tour |
| 4   | `teacher/QuestionBuilder.tsx` (759)                                                                            | `KINDS` -> `lib/questionKinds.ts`; `BuilderBar`, `KindPicker`, `AnswerEditor` (the 190-line inner render), `SkillSuggestions`; `useQuestionDraft` hook                                                        | Medium: biggest form, few unit tests  |
| 5   | `pages/ReefPage.tsx` (568)                                                                                     | `ReefStarter`, `AvatarPanel`, `ReefFeed` components; `useReefPage` hook                                                                                                                                       | Medium                                |
| 6   | `components/QuizStage.tsx` (443)                                                                               | `Prompt`, `startingList` out; one input component per answer kind (`OrderAnswer`, `MatchAnswer`, `MultiAnswer`); `useQuizRound` hook                                                                          | Medium: answers reach `submit_answer` |
| 7   | `teacher/ClassDetail.tsx`, `GamesPanel.tsx`, `StudentProfile.tsx`, `ClassReef.tsx`, `GamePlayer.tsx` (316-377) | Section components + one hook each                                                                                                                                                                            | Low-medium                            |
| 8   | `draft-questions/index.ts` (125-line handler)                                                                  | `readRequest` (validation), `runDraft` (provider call, already in `providers.ts`/`try_draft.ts`), `checkDraft` (output validation), `respond`                                                                 | Low: `draft_test.ts`, `deno check`    |
| 9   | `boat-race/BoatRaceScene.ts` (632)                                                                             | `Boat` (sail, wake, move), `Course` (`paintCourse`, buoys, marks); rules stay in `race.ts`                                                                                                                    | Medium: perf run before/after         |
| 10  | `reef-defense/ReefDefenseScene.ts` (809)                                                                       | `TowerPad`/`Tower` (`build`, `openMenu` 93 lines, `fire`), `WaveSpawner` (`sendWave`, `spawn`), `Enemy`, `layMap` -> `ReefMap`; rules stay in `defense.ts`                                                    | Medium                                |
| 11  | `puffer-launch/PufferLaunchScene.ts` (1,054)                                                                   | `Castle` (build, `knockOut`, `knockTopOff`, physics clear), `Slingshot` (input, aim, band, `launch`), `TutorialOverlay` (`showTutorial`, `showDemo`)                                                          | Medium-high: physics                  |
| 12  | `reef-runner/ReefRunnerScene.ts` (1,340)                                                                       | `Turtle` (create, swim, lives), `Gate` (`buildGate` 90 lines), `ReefScenery` (walls, life, schools), `RunnerHud` (`createPromptAndHud` 110 lines); pacing stays in the scene                                  | High: paces itself, perf-sensitive    |

## Not planned (and why)

- **Data and drawing files**: `lib/reef.ts` (371 of 499 lines are the `REEF_CATALOG` table), `lib/fishShapes.ts`,
  `games/*/art.ts`, `reef-world/buildings/*`, `shared/art.ts`. Long, but each function draws one picture; splitting
  them risks visible changes and perf for little gain.
- **`shared/QuestionScene.ts`** (556; `handleResult` 64 lines): every game runs through it. Becomes an issue.
- **`target-shoot/TargetShootScene.ts`**: #115 (open) would delete it.
- **Mirrored rules** (`grading.ts`, `scoring.ts`, `stars.ts`, `coins.ts`, `cosmetics.ts`) and applied migrations.
- Tests (`draft_test.ts`) and generated `database.types.ts`.

## Done

Every PR changes structure only. Each one has a characterization test that was run against the old code too, and
passes before and after. Each one also passes typecheck, lint, format, unit tests, build (main chunk 452.88 kB,
unchanged), test:db and the e2e smoke test. Required review is requested from both teammates on each.

| PR   | File (lines before)                                                                 | Split into                                                                                                                                                                                                                                                                      | Longest function |
| ---- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| #142 | `lib/questionSet.ts` (527)                                                          | `questionLimits.ts`, `questionChecks.ts` (one checker per concern; one `distinctTextIssues` replaces four copies), `questionSet.ts` (parsing; re-exports the rest)                                                                                                              | 133 -> 45        |
| #143 | `teacher/StudentsPanel.tsx` (541)                                                   | `RosterTable`, `RosterRow`, `AssignmentsTable`, `NameEditor`, `SupportsEditor`; `useRosterActions`; `lib/gradebook.ts`                                                                                                                                                          | 470 -> 104       |
| #144 | `pages/StudentHome.tsx` (714)                                                       | 13 components in `components/student/`; `useStudentGames`, `useGameLauncher`, `usePickedClass`, `useShopActions`; `lib/studentPlays.ts`                                                                                                                                         | 628 -> 129       |
| #145 | `teacher/QuestionBuilder.tsx` (759)                                                 | `BuilderBar`, `BuilderNav`, `BuilderMeta`, `QuestionCard`, `AddPanels`, `fieldErrors`; `useBuilderQuestions`, `useBankSaver`, `useFocusLater`; `lib/questionKinds.ts`, `lib/questionList.ts`                                                                                    | 657 -> 160       |
| #146 | `pages/ReefPage.tsx` (568)                                                          | 8 components in `components/reef/` (`FreshList` replaces a block written twice); `useReefActions`, `useMyFish`; `lib/reefPlacing.ts`                                                                                                                                            | 520 -> 150       |
| #147 | `components/QuizStage.tsx` (443)                                                    | `quiz/QuizHeader`, `QuizPrompt`, `QuizAnswerInputs` (one input per answer kind), `QuizActions`; `useQuizRound`, `useQuizTimer`, `useChoiceKeys`; `lib/quizAnswer.ts`                                                                                                            | 380 -> 122       |
| #148 | `teacher/ClassDetail.tsx` (377), `GamesPanel.tsx` (316), `StudentProfile.tsx` (348) | `JoinCodeTile`, `ClassStatTiles`, `ClassSettings`, `ClassTabBar`, `ClassTabContent`, `GameRow`, `GameEditors`, `GamePreview`, `ProfileTiles`, `ProfileGames`, `ProfileSections`, `MenuButton`; `useJoinCode`, `useOptimisticToggle` (replaces four copies), `useStudentProfile` | 340 -> 115       |
| #150 | `components/GamePlayer.tsx` (380), `ClassReef.tsx` (348)                            | `GamePlayerBar`, `GameStage` (Phaser still lazy), `classReef/*` (4); `useAnswerTally`, `useRoundFinish`, `useReadAloud`, `useReefSettings`, `useFullscreen`; helpers in `lib/endScreen.ts`, `lib/retry.ts`, `lib/reef.ts`                                                       | 325 -> 161       |
| #151 | `draft-questions/index.ts` (125-line handler)                                       | `request.ts` `readRequest()` (validation), `chooseProviders()`, `usage.ts` (`callsToday`, `callLogger`), `draftReply()`; the provider call was already in `chain.ts`/`providers.ts`                                                                                             | 125 -> 60        |

Also in the series: #141 brings Todd's #116 and #117 onto `main` without #115 (not a structure change).

## After

Measured on all nine PRs merged together (a scratch tree, not pushed), with the same script as the baseline.

| Measure                              | Before (`main` at #139) | After                                            |
| ------------------------------------ | ----------------------- | ------------------------------------------------ |
| Source files over 300 lines          | 32                      | 22                                               |
| Functions over 300 lines             | 7                       | 0                                                |
| Functions 151-300 lines              | 20                      | 18                                               |
| Longest function                     | `QuestionBuilder`, 657  | `NewGameForm`, 237 (not in the plan)             |
| Functions over 50 lines              | 124                     | 148                                              |
| Lines inside functions over 50 lines | 14,855                  | 13,605                                           |
| Functions nested more than 3 deep    | 6                       | 6 (art, textures, `retrying`, Gemini; untouched) |
| Main chunk                           | 452.88 kB               | 452.88 kB                                        |
| Unit and component tests             | 499                     | 564 (+65 across the PRs) and 1 new Deno test     |

How to read it:

- The count of functions over 50 lines went **up**. Each 300-700-line component became several components of
  50-160 lines, most of it JSX markup.
- The useful change is at the top: nothing over 300 lines, and the longest function a third of what it was.
- The re-measured baseline gives 32 files over 300 lines, not the 33 in the plan above. I couldn't reproduce the
  earlier count, so the table uses 32.

## Left as issues

- #152: the four big scenes (plan rows 9-12), each needing a perf run before and after.
- #153: `QuestionScene.handleResult` and the base scene.
- #154: the remaining long components and drawing functions, and the six nested blocks.
- #155: #115's migration is dated before migrations already applied on `main`.

## Blockers to sort out first

- Scene refactors (rows 9-12, #152) wait for #141 (Todd's #116 and #117 on `main`) and the decision on #115 (#155).
