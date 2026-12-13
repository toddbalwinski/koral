# Demo guide

How to show Koral to an audience (a class presentation, a teacher, a reviewer): both the teacher and the
student side, in about 10 minutes, without anything that can fail on stage.

## The setup: demo mode (`npm run demo`)

```sh
npm install        # once
npm run demo       # opens http://localhost:5199/?demo&as=teacher
```

Demo mode is the real app (every screen, game and rule) running on the in-memory database from the browser
smoke test (`e2e/supabase-mock.ts`), filled with a lively class: Room 5, four students with plays, a class reef
with 34 things built, goals, and coins. Why it's the right way to demo:

- **No Google sign-in and no school accounts.** The teacher is Tina Teacher, the student is Ana Perez.
- **No network needed after it starts**, so venue Wi-Fi can't break it, and it never touches the real (hosted)
  database or real students' data.
- **Both sides share one class.** Open a second tab at `http://localhost:5199/?demo&as=student`. A game finished
  in the student tab shows up in the teacher tab: switch to it and it reloads with the new results (the
  "the teacher sees it right away" moment). In one tab, the **Switch to student / Switch to teacher** button in
  the demo bar (bottom right) does the same.
- **Reset demo** (demo bar) puts the class back to the start. Do it right before presenting.
- Worksheet import answers with a canned draft (two questions), so the AI flow can be shown without a key.

What it isn't: the data lives in the browser (localStorage), so it's per laptop and resets with **Reset demo**.
For a "this is real" moment, see [Optional: the live app](#optional-the-live-app).

## Before you present (10 minutes ahead)

1. Plug the laptop in (on battery, macOS and Chrome cap games at 30 fps), and close other apps.
2. `npm run demo`. Click **Reset demo**. Open the student tab (`/?demo&as=student`). Keep the teacher tab first.
3. Each side shows a first-run tour once. Either step through it in the demo (it's a feature) or click
   **Skip tour** in both tabs beforehand.
4. Browser zoom 100%, full screen (Ctrl+Cmd+F / F11), sound on (each game has its own music; mute is one click).
5. Optional: record a backup screen video of the whole script, in case the projector or laptop misbehaves.

## Script (about 10 minutes)

### 1. Teacher: the class at a glance (2 min) - teacher tab

- **Home**: a card per class with its reef. **Room 5**: the class code students join with, students, plays, class
  average; **Reef** and **Settings** (leaderboard, coins and shop, reef) have their own tabs.
- **Games**: each game's cover, who has played, the class average. Open **Results** on _Fractions of a set_: the
  80% goal, who met it, per-question accuracy (most-missed first), and a review for the students who missed.
- **Insights** tab, then a student's profile: what they're good at and what to reteach.

### 2. Teacher: make a game in under a minute (1.5 min)

- **+ New game**: pick questions from the bank (grade 4 math), or **From a worksheet**: upload any PDF and the AI
  drafts questions to check and edit (canned in demo mode; with a key on the real app, Gemini or Claude).
- Pick a game (the picker shows what each one plays), a preset (Relaxed / Standard / Challenge), a goal. The
  summary sentence says exactly what students will get. Save.

### 3. Student: play (3.5 min) - switch to the student tab

- **Hi, Ana**: the Play next card, today's review of missed questions, coins, and the class reef's goal.
- Play the new game (or **Times tables**): **Start**, "Ready?", tap or press 1-4, instant feedback, a combo streak, the
  end screen with stars, coins and the missed questions to practice. In Times tables, shoot the ducks between
  answers. Point out: the game never knows the answers; the server grades every tap.
- **Settings** -> Reading: the dyslexia-friendly font and strong colours; **Read aloud** in a game.
- **Open the shop** or **Add to the reef**: spend coins on looks or the shared class reef.

### 4. Teacher: it's already there (1.5 min) - switch back to the teacher tab

- It reloads by itself: the game now shows **1 of 4 played** and Ana's score; open **Results** for her answers.
- Leaderboard privacy: classmates only ever see "First L."; teachers can flag a name.

### 5. Close (1 min)

- The stack in one line: React + Phaser games, Supabase (Postgres with row-level security), grading and points in
  database functions, so answer keys never reach students' browsers.
- What's next (pick from [roadmap.md](roadmap.md)).

## If something goes wrong

- A screen looks stuck or wrong: **Reset demo**, then reload.
- A tour is in the way: **Skip tour** (the demo bar can't be clicked while a tour is open).
- A game is slow: plug in, close other tabs. Every game has reduced motion (system setting) if needed.
- `npm run demo` says the port is in use: another server is on 5199; stop it, or run
  `npx vite --config e2e/vite.config.mjs --port 5200` and open `http://localhost:5200/?demo&as=teacher`.

## Optional: the live app

To show it running for real (Google sign-in, the hosted database), use `npm run dev` with `.env.local`, a teacher
Google account and a student account in two Chrome profiles. Do this only as a short add-on after the demo-mode
script: it depends on Wi-Fi and Google sign-in, and it writes to the shared hosted database (use a "Demo" class,
not real students). Puffer Launch appears in both modes once `puffer-launch` is merged.
