# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Teachers of grades 3-5.** They turn their own material (a worksheet, a PDF, spreadsheet rows, or the
  built-in question bank) into games, assign them to a class with a due date, and read the results to see who
  needs help. Busy adults between lessons: they need speed, clarity and trust in the numbers.
- **Their students, age 8-10.** They join a class with a code, play the assigned games, practise what they
  missed, and spend what they earn on the class's shared reef. Often on school Chromebooks, sometimes on phones
  at home; early readers.

When the two pull in different directions, the screen decides: teacher screens are designed for teachers,
student screens (home, games, reef, progress) for students. Neither wins globally.

## Product Purpose

Koral makes practice something a class wants to do. A teacher's own content becomes an arcade-style game in
minutes; every right answer earns coins and stars that grow one underwater reef the whole class shares. Success
is a teacher building a game from a worksheet in under five minutes and students coming back to practise
without being told.

## Positioning

- **Your worksheet becomes a game.** Teachers bring their own material instead of searching a public library of
  other people's quizzes.
- **Learning grows a shared reef.** Progress builds one explorable world the whole class owns together, not
  individual loot or a ranking.

## Operating Context

- Classroom and homework use; Google Classroom is where teachers usually post the class code.
- Google sign-in only. Students join by class code; a teacher can lock joining or issue a new code.
- School Chromebooks are the baseline device: games must hold frame rate on modest hardware (see
  `context/perf-baseline.md`).
- Teacher flow: question builder (or import) -> game form (template, due date, difficulty, goal) -> results,
  insights, gradebook CSV.
- Student flow: home (what to play next, today's review, class reef goal) -> game -> end screen (stars, coins,
  practise what you missed) -> reef shop and Reef World.

## Capabilities and Constraints

- Games: Target Shoot, Fish Catch, Boat Race, Reef Runner, Bubble Pop (Phaser, multiple choice / true-false /
  word-bank blanks) and Quiz (React, every question type). Answers are graded on the server; games never see
  answer keys.
- Question types: multiple choice, true/false, fill in the blank (word bank or typed), number, pick all, order,
  match; optional picture, explanation and skill per question.
- Rewards: points, stars, coins, cosmetics shop, daily review, streaks, badges, class reef goal, cheers.
- Supports per student: extra time, read-aloud, fewer choices; reading options (easier font, strong colours);
  reduced motion respected.
- Worksheet-to-questions with Claude is built but not yet deployed.
- Undecided: who may become a teacher, guest/nickname join, live hosted mode, privacy/COPPA review.

## Brand Commitments

- Name: **Koral**. Logo: `src/app/assets/koral-logo.svg`. Ocean and reef world throughout (fish, turtle,
  boats, bubbles, coral).
- Voice: short, plain sentences a grade 3 reader can follow; kind, never scolding. Due dates are gentle nudges,
  never errors; mistakes lead to "practise these", not a red mark.

## Evidence on Hand

None yet. Koral is a capstone project with no pilot classes, teachers, testimonials or usage numbers. Nothing may
imply real classroom use, results, or endorsements. Real assets: the question bank (`content/question-bank`,
651 questions, grades 3-5, not yet teacher-reviewed) and the in-app reef art (`public/reef/`).

## Product Principles

1. **The teacher's own content first.** Every feature should make it faster to turn what a teacher already has
   into practice.
2. **Effort builds something shared.** Rewards feed the class reef, so progress feels collective, not a ranking.
3. **Kind by default.** Gentle due dates, practice after mistakes, opt-in leaderboards with short names.
4. **Fair and trustworthy.** Grading, timing and coins are decided on the server; teachers can trust the numbers.
5. **Works for an 8-year-old on a Chromebook.** Reading level, tap size and frame rate are requirements, not
   polish.

## Accessibility & Inclusion

- Early readers: read-aloud, an easier font option, short copy.
- Per-student supports (extra time, fewer choices) and reduced motion with no shake, particles or ambient
  movement.
- Keyboard play in every game (keys 1-4); high-contrast option.
