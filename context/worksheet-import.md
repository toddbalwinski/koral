# Worksheet to questions (upgrade-plan chunk 6)

A teacher uploads a worksheet PDF in the question builder (**From a worksheet**), picks the game it's for, and AI
drafts questions that suit that game; the teacher checks and edits them before anything is saved.

Status (2026-12-11): the multi-provider version (`ai-worksheet-drafts`, merged in #139) was tested with real Gemini
and Groq keys; its migration `20261210000001_ai_drafts` is applied on the hosted project. The function itself is
deployed by hand (`supabase functions deploy draft-questions`). `worksheet-draft-jobs` adds the limits, the progress
bar and the finish notifications below (migration `20261211000000_draft_limits`).

## Flow

1. **From a worksheet**: a PDF (up to 10 MB), the game it's **Made for** (defaults to the game being set up; "Any
   game" otherwise) and how many questions (1-30).
2. The browser reads the PDF's text with `unpdf` (lazy chunk, only loaded here) and sends the PDF, its text, the
   game and the grade to the `draft-questions` edge function with the teacher's token. Nothing is stored.
3. The function calls `claim_worksheet_draft()` as the teacher before spending anything (teachers only, and the
   [limits](#limits)); a limit answers 429 with when to try again.
4. It builds the instructions and JSON schema from the game's **profile** and tries the providers in order until
   one drafts usable questions (see [Providers](#providers)). Every call is logged in `ai_calls`.
5. The browser checks the reply with the same profile (`worksheetDrafts()` in `src/lib/worksheetImport.ts`): each
   item becomes a QuestionSet question (`draftItemQuestion()`), must pass the builder's own checks
   (`questionNeeds()`), and answers too long for the game are flagged. Questions arrive marked `aiDrafted`, with
   their topic and explanation; the set's title and subject are filled in only if the teacher left them empty.
6. If the teacher saves a drafted question to their bank, it's saved with `source = 'ai'`.

A draft that yields nothing usable gives the teacher's daily draft back (`release_worksheet_draft()`); one that
works is marked finished (`finish_worksheet_draft()`), so the teacher can start the next.

## Limits

`worksheet_draft_limits()` (SQL) holds the numbers; `claim_worksheet_draft()` enforces them and
`worksheet_draft_allowance()` shows them on the upload panel ("18 of 20 drafts left today (6 more this hour)", or why
not and when: "You can draft 8 worksheets an hour. Try again in about 21 minutes.", with the button off until then).

| Limit                    | Why                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------- |
| One draft at a time      | A draft still running (claimed, not finished, under 2 minutes old) blocks the next.   |
| 8 an hour per teacher    | Stops a burst from one account.                                                       |
| 20 a day per teacher     | The original allowance (rolling 24 hours).                                            |
| 10 a minute for the site | The providers' free tiers are shared by everyone (Groq is about 2-3 drafts a minute). |

A limit is SQLSTATE `KR429`, which the function answers with 429. The site-wide count isn't locked, so a burst can
pass it by a draft or two. A draft-questions deployed before `20261211000000_draft_limits` never marks drafts
finished, so with it each draft blocks the next for 2 minutes: deploy the function after the migration.

## Progress and notifications

The draft runs outside the panel (`src/lib/worksheetJob.ts`, one per tab), so the teacher can close the panel or the
builder and keep working. The panel shows a progress bar by stage (reading the PDF, writing questions, checking the
answers; `draftProgress()`): the model's reply comes all at once, so the writing stage eases toward 90% (about half
way at 8 s, the usual time) rather than pretending to know. Elsewhere `WorksheetJobToast` (on every teacher page,
inside the builder dialog when it's open, since a modal makes the page inert) shows the same bar, then "N questions
ready" with **Review**: the open builder opens its worksheet panel, or the new-game form opens its builder, and the
panel focuses the result. With nowhere to show it, the toast says where to go; the result waits.

If the teacher is in another tab when it ends, the tab title gets a mark (cleared on return) and, if they turned on
"Also notify me" (asks the browser's permission; remembered in localStorage), a browser notification that opens the
result when clicked. Leaving the page while a draft runs asks first: the draft lives in the tab and a reload loses it
(the claim is still used).

## Game profiles (`supabase/functions/_shared/drafting.ts`)

One file, shared by the edge function (Deno) and the app (it imports it by path), so the prompt and the checks
can't drift apart. Each game template has a profile; a test keeps the list equal to `GAME_TEMPLATES`.

| Game                                              | Kinds                                                       | Choices | Longest answer |
| ------------------------------------------------- | ----------------------------------------------------------- | ------- | -------------- |
| Target Shoot, Fish Catch, Boat Race, Angler Light | multiple choice, true/false, word-bank blank                | 3-4     | 18-20          |
| Bubble Pop, Pearl Drop                            | the same                                                    | 3-4     | 14             |
| Reef Defense                                      | the same                                                    | 3-4     | 24             |
| Puffer Launch                                     | multiple choice, word-bank blank (a castle per answer)      | 4       | 12             |
| Reef Runner                                       | multiple choice, true/false, word-bank blank                | 2-4     | 16             |
| Quiz                                              | all of these plus typed word/number, pick-all, order, match | 3-4     | 60             |
| Any game (none chosen)                            | the arcade kinds                                            | 3-4     | 18             |

Arcade drafts never have typed answers: the app can ask a typed question in a panel over an arcade game, but the
panel covers the game and reads like the Quiz (a teacher thought Puffer Launch had "turned into a quiz"), so typing
is left to the Quiz. If a typed number arrives anyway (an older function, or a model ignoring the schema), the app
turns it into multiple choice with nearby wrong numbers (`nearbyNumbers()`), and tops up a numeric question that has
too few choices for the game; both are flagged for the teacher.

The schema's `kind` enum is limited to the game's kinds, so a provider that enforces schemas can't return a kind
the game can't play; the app drops any that slip through anyway.

## The draft item (one shape for every kind)

`DraftItem`: `kind`, `prompt`, `answer`, `wrong[]`, `also[]`, `items[]`, `pairs[]`, `explanation`, `topic`,
`difficulty` (1-3), `check`. Every field is always present ("" or [] when unused) so strict-mode schemas work on
every provider. It maps straight onto the QuestionSet contract (`Question` types in `src/lib/types.ts`), and its
labels onto the bank's: `topic` is the question's `topic` (the bank's and skills view's skill, with the SOL strand
when the worksheet names one), `subject` the set's subject. So a kept draft is an ordinary question: it saves to
`teacher_questions` like any other (with `source = 'ai'`), and could be promoted to the shared `question_bank` later
(see [admin-dashboard-plan.md](admin-dashboard-plan.md)).

## Providers

`supabase/functions/draft-questions/providers.ts`. Each provider is used only if its key is set (Supabase function
secrets, never `VITE_*`). Default order, free tiers first:

| Provider           | Secret               | Reads                              | Default model           | Free tier (check the provider's page)                |
| ------------------ | -------------------- | ---------------------------------- | ----------------------- | ---------------------------------------------------- |
| Google Gemini      | `GEMINI_API_KEY`     | the PDF itself                     | `gemini-3.5-flash-lite` | yes (AI Studio; limits per project, shown there)     |
| Groq               | `GROQ_API_KEY`       | the text                           | `openai/gpt-oss-120b`   | yes (about 1,000 requests a day)                     |
| OpenRouter         | `OPENROUTER_API_KEY` | the text, or the PDF (free parser) | `openrouter/free`       | 50 requests a day (1,000 after buying $10 of credit) |
| Cerebras           | `CEREBRAS_API_KEY`   | the text                           | `gpt-oss-120b`          | $5 trial credit, then paid                           |
| Anthropic (Claude) | `ANTHROPIC_API_KEY`  | the PDF itself                     | `claude-sonnet-5-5`     | no (paid)                                            |

- **Fallback:** a busy (429), down, unset or confused provider hands over to the next at once; only the last one
  retries a rate limit. A reply without usable JSON counts as a failure. If all fail, the teacher hears the most
  useful reason ("busy, try again in a minute" first).
- **Daily caps:** `DRAFT_DAILY_CAPS` (default `groq=900,openrouter=45`) stops sending work to a provider before
  its free quota runs out, counted from `ai_calls` (UTC days).
- **Order and models:** `DRAFT_PROVIDERS` (e.g. `gemini,groq,openrouter`) and `GEMINI_MODEL`, `GROQ_MODEL`,
  `OPENROUTER_MODEL`, `CEREBRAS_MODEL`, `CLAUDE_MODEL`.
- **Order:** Groq first when the worksheet's text is good (it answers in seconds), Gemini first for scans and
  for text that lost its layout (`layoutLost()`); set `DRAFT_PROVIDERS` to override. **Scanned PDFs** (no text) only go to providers that read the PDF itself (Gemini,
  OpenRouter, Claude).
- **Gemini:** `gemini-3.5-flash-lite` by default (`GEMINI_MODEL`); a 503 is retried on `GEMINI_FALLBACK_MODEL`
  (default `gemini-flash-latest`; empty turns it off) instead of the same busy model.
- **Time:** each provider gets at most 40 s while another is still waiting; the function stops after about 95 s and the
  app after 110 s ("This is taking too long..."), with a running seconds count meanwhile. Output tokens scale with
  the number of questions (`draftMaxTokens()`), and Groq's are capped at 5,000 so a request fits its free tier.
- **One key per provider.** Rate limits are per project or organization, so extra keys from one project add
  nothing, and making extra accounts or projects to multiply a free quota breaks most providers' terms. More
  capacity comes from more providers (above) or a paid tier.
- GitHub Models was retired on 2026-07-30; Mistral's free tier wasn't confirmed, so it isn't wired in.

## Measured (2026-12-10, real keys, three grade 5 worksheets)

The worksheets: distributive property (typed text), mixed numbers to improper fractions (stacked fractions), and
adding/subtracting money (column sums). 20 drafts across every game profile with Groq and Gemini, each run through the
app's own conversion and checks (every question valid, the set fits its game with no Quiz fallback, no typed
answers in arcade games, exactly 4 choices in Puffer Launch), arithmetic checked against the worksheets, and every set
played to the end in its game.

| Provider / model               | Time              | Notes                                                                                                                                                                                                                                                      |
| ------------------------------ | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Groq `openai/gpt-oss-120b`     | 2-4 s             | Correct answers. Free tier: 2-3 drafts a minute, then `busy` and the next provider takes over. Its strict JSON sometimes fails: asked again in JSON mode. Given scrambled text (stacked fractions), it writes its own problems instead of the worksheet's. |
| Gemini `gemini-3.5-flash-lite` | 3-8 s (once 28 s) | Default. Correct answers, and it reads the worksheet's own problems from the PDF, stacked fractions included. Free tier: a burst of calls hits the per-minute quota (429), and the next provider takes over.                                               |
| Gemini `gemini-flash-latest`   | 20-66 s           | The fallback when flash-lite is overloaded; often "high demand" (503) itself.                                                                                                                                                                              |

So: Groq first when the worksheet's text is good, Gemini first for scans **and for text that lost its layout**
(`layoutLost()`: bare-number lines, 43% on the fractions worksheet, 0% on the others). Models still sometimes mark a
correct expression as a wrong choice on math worksheets ("4 × (50 − 7)" for 4 × 43): the app removes any wrong
choice whose arithmetic value equals the right answer's (`mathValue()` / `sameValue()`), except when the question
asks for simplest form (10/4 really is wrong there), and tells the teacher. A model listing the right answer among
the wrong ones is cleaned up the same way; a gap written as `__` counts as `___`. Models also sometimes quiz a typo
in the worksheet's answer key; the teacher's review catches those.

## Privacy

Worksheets go to whichever provider answers. Free tiers may use what they're sent to improve their products, so
teachers should upload **blank** worksheets (no student names or work); the upload screen says so. With
student-identifying content, use only paid tiers (Gemini with billing on, Claude). `ai_calls` holds no personal
data (no teacher id, no worksheet text) and is purged after 180 days. See [privacy.md](privacy.md).

## Deploy

```sh
supabase db push                                    # migrations deploy on merge to main (Deploy database workflow)
supabase functions deploy draft-questions           # bundles ../_shared/drafting.ts with it
supabase secrets set GEMINI_API_KEY=... GROQ_API_KEY=... OPENROUTER_API_KEY=...   # any you have
```

Before deploying, try the providers locally with real keys (same prompt, schema and chain; nothing is claimed,
logged or saved): put the keys in a file outside the repo and run

```sh
npx deno run --no-config --node-modules-dir=none --allow-read --allow-env --allow-net \
  --env-file=$HOME/koral-secrets.env supabase/functions/draft-questions/try_draft.ts worksheet.pdf fish-catch 5
```

(each provider on its own; add `--chain` for the fallback order). After deploying, draft one real worksheet per provider (`DRAFT_PROVIDERS=groq` etc. to force one), and check
`select provider, outcome, http_status, duration_ms, questions from ai_calls order by created_at desc limit 20;`.

## Tests

- `src/games/drafting.test.ts`: profiles match the templates, limits match the app's, the prompt and schema per game.
- `src/lib/worksheetImport.test.ts`: every kind to a question, Quiz-only kinds kept out of arcade games, skips, long
  answer checks, suggestions.
- `supabase/functions/draft-questions/draft_test.ts` (Deno, stand-in network):
  `npx deno test --no-config supabase/functions/draft-questions/draft_test.ts`: the chain's order, caps and
  fallback, each provider's request, error mapping, the JSON-mode retry.
- `supabase/tests/behaviors.sql`: `source`, the `ai_calls` lockdown and purge, each draft limit and its message,
  the allowance, finishing and giving back.
- `src/lib/worksheetJob.test.ts`: the job's stages, errors, a late reply after Discard, Review targets, the
  progress curve, the wait words and limit messages.
- The smoke test drafts through the mock (`window.__draftDelayMs` slows it): the allowance line, the progress bar,
  closing the panel, the toast and Review. The real PDF text extraction was checked in the built app.

## Still to do

- First real draft with each provider key; then a prompt eval (6.7): 10 real worksheets (typed, scanned, with and
  without an answer key) per game profile, run before and after any prompt or model change.
