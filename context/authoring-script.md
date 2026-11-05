# Authoring script (usability test)

The task we time in teacher usability tests: turn a 10-question worksheet into an assigned game. Success
metric (proposal): **under 5 minutes**. Form layout per [game-design.md](game-design.md) §10.

## Setup (moderator)

- Teacher account with one class (grade 4), signed in, on the class page. No saved question sets.
- Give the teacher the task card below. Start the timer when they finish reading it; stop it when the
  game appears in the class's game list. Don't help unless they're stuck for 60 seconds (note it).
- Record: total time, clicks or keystrokes per step, hesitations over 5 s, wrong turns, and any setting
  they open "More options" to look for.

## Task card (read to the teacher)

> Make a game for your class from 10 grade 4 multiplication questions in the question bank. Use any game
> you like. It's due next Friday, students should have plenty of time to answer, and they should get at
> least 80% right.

## Expected path (19 actions)

Measured in a scripted dry run of the real form (2026-11-05, B3):

| #    | Step                                                    | Action       |
| ---- | ------------------------------------------------------- | ------------ |
| 0    | Class page: **New game** (not counted below)            | click        |
| 1    | Type a question set title                               | click + type |
| 2    | **📚 Add from question bank**                           | click        |
| 3    | Topic: multiplication (grade starts on the class grade) | select       |
| 4-13 | Tick 10 questions                                       | 10 clicks    |
| 14   | **Add 10 questions to my set**                          | click        |
| 15   | Pick a game card                                        | click        |
| 16   | Due date                                                | click + type |
| 17   | Difficulty: **Relaxed** ("plenty of time")              | click        |
| 18   | Goal: **Get at least 80% correct**                      | select       |
| 19   | **Create game**                                         | click        |

The summary under the form should then read: "There's no timer, and students need 80% correct to meet the
goal by Friday." (or the date, if Friday is more than 6 days away).

**Estimate** (keystroke-level model: about 1.3 s per point-and-click, 1.35 s to decide each step, 0.3 s
per typed character, plus about 3 s to read each of the 10 picked questions): roughly **1.5-2 minutes**
for a teacher who knows the bank. This is a model, not a measurement; the usability test replaces it.

## What to watch for

- Do they find the question bank without help?
- Do they understand the presets from their one-line descriptions, or open "More options" to set a timer?
- Do they read the summary sentence before creating the game?
- Does "Goal" make sense, and do they expect to see it in Results afterwards?
