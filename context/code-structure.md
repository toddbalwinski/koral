# Code structure

Goal: smaller files and functions with one job each, **without changing behaviour** (all existing tests pass
unchanged; new tests only for extracted pieces). Measured on `main` at the merge of #139, 2026-12-10.

## Baseline (before)

| Measure                                                                                   | Count                              |
| ----------------------------------------------------------------------------------------- | ---------------------------------- |
| Source files over 300 lines (`src/`, `supabase/functions/`; no tests, no generated types) | 33                                 |
| Largest file                                                                              | `ReefRunnerScene.ts`, 1,340 lines  |
| Functions over 50 lines (React components count as functions)                             | 124                                |
| Longest function                                                                          | `QuestionBuilder` (component), 657 |
| Functions nested more than 3 deep                                                         | 6                                  |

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

| PR     | File                       | Split into                                                                                                                                                                                                                                                                                                                                          | Lines after                                                                             |
| ------ | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| (this) | `lib/questionSet.ts` (527) | `questionLimits.ts` (limits, issue keys), `questionChecks.ts` (`idIssues`, `extrasIssues`, `promptIssues`, `typedIssues`, `choiceIssues`, `answerKeyIssues`, `listIssues`, `pairIssues`, `setFieldIssues`; one `distinctTextIssues` replaces four copies of the same loop), `questionSet.ts` (parsing; re-exports the rest, so no importer changed) | 193 + 318 + 66; longest function 133 -> 45 lines (`cleanQuestion`, unchanged); +4 tests |

## Blockers to sort out first

- Scene refactors (rows 9-12) wait for #141 (Todd's #116 and #117 on `main`) and the decision on #115.
