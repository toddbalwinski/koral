# Koral

Koral is a web app where teachers of grades 3 to 7 turn questions into games for their class. A teacher writes
questions, picks them from a question bank aligned to the Virginia Standards of Learning, or drafts them from an
uploaded worksheet, then puts them in one of ten games. Students join the class with a code and play in the browser.
The server grades every answer, and the teacher sees each student's results. Capstone project for CS 4971 at the
University of Virginia, Fall 2026.

## Team

| Name           | Computing ID |
| -------------- | ------------ |
| Todd Balwinski | fyp8ay       |
| Zachary Bernas | gjv6js       |
| Srikar Nadella | nqk7sp       |

## Links

- Hosted app: https://koral-theta.vercel.app/
- Source code: https://github.com/uva-cs4971-f26/orange-09

Koral runs in the browser, so there is no app to install.

## Installation

You only need this to run Koral on your own computer. It needs Node 22 or later and a Supabase project with Google
sign-in turned on.

```sh
npm install
cp .env.example .env.local   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Apply the files in `supabase/migrations/` to the Supabase project in filename order (`npx supabase link`, then
`npx supabase db push`), and add `http://localhost:5173` to the project's redirect URLs.

To try Koral without a Supabase project, run `npm install` and then `npm run demo`. Demo mode opens
`http://localhost:5199/?demo&as=teacher` with a sample class, and a bar at the bottom switches between the teacher
and a student.

## Test accounts

Sign in with any Google account. Each account chooses teacher or student once, the first time it signs in, so you
need two Google accounts to try both.

- Student: choose Student, then join "Koral sample class" with the code `PUWE5X`. It has one game of each type.
- Teacher: choose Teacher and enter one of these invite codes: `GRADER2A`, `GRADER3B`, `GRADER4C`, `GRADER5D`,
  `GRADER6E`. Each code works for one account and expires on January 31, 2027. A new teacher has no classes yet, so
  make one first.

## Usage

As a teacher:

1. Make a class on the home page. The class page shows the code students use to join.
2. On the Games tab, choose "+ New game". Name the game, pick its questions, choose one of the ten games, and set a
   due date or timer if you want one. Preview plays it the way a student would.
3. Use a game's More menu to put it in a folder, pin it, label it, mark it done, archive it, or edit it.
4. Follow the class on the Results, Students, Insights and Reef tabs. The Students tab downloads a gradebook as a CSV
   file.

As a student:

1. Join a class with its code. The home page shows what to play next and any missed questions to review.
2. Open a class to see its games under To do and Finished, and press Play. Answer by tapping, clicking, or pressing
   keys 1 to 4.
3. Stars from games earn coins. Spend them in the shop, add things to the class reef, and explore the reef world.
4. My progress shows your scores in each class.

## Sources

Code libraries and services: React, Vite, TypeScript, Phaser (the games), Supabase (sign-in, database and server
functions), unpdf and PDF.js (reading worksheets), and Vercel (hosting). Tests use Vitest, Testing Library and
Playwright. `package.json` lists every package.

Art and fonts: game sprites from Kenney (https://kenney.nl), released as CC0 and listed in
`src/games/assets/kenney/CREDITS.md`. The fonts are Lexend, Instrument Sans and OpenDyslexic, from Fontsource. The
team drew the rest of the art in code, and the browser makes the sound effects and music with the Web Audio API.

Questions: the team wrote the question bank, following the Virginia Standards of Learning for grades 3 to 7. None
are copied from released state tests.

Generative AI:

- Claude Code (Anthropic, Claude Opus models) helped write code, tests, database migrations, and documentation. Team members directed it and reviewed its changes in pull requests.
- GitHub Copilot's coding agent made two commits.
- The app's "From a worksheet" feature drafts questions with an AI model, and the teacher reviews them before saving.
  It uses Google Gemini, Groq, OpenRouter, Cerebras and Anthropic Claude
  (`supabase/functions/draft-questions/providers.ts`).

## Honor pledge

On our honor as students, we have neither given nor received unauthorized aid on this assignment.

Todd Balwinski (fyp8ay), Zachary Bernas (gjv6js), Srikar Nadella (nqk7sp)
