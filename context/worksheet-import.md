# Worksheet to questions (upgrade-plan chunk 6)

Built in `worksheet-import`; **deployed** (2026-12-02): the `worksheet_drafts` migration is applied and
`draft-questions` v2 is active on the hosted project. It answers "not set up yet" until the `ANTHROPIC_API_KEY`
function secret is set. Who may be a teacher (P2) is still open; until then the daily limit is the only cap on
API spend.

## Flow

1. In the question builder, **From a worksheet**: a PDF (up to 10 MB), and how many
   questions (1-30, default 10).
2. The browser sends it (base64, no Storage upload, nothing kept) to the `draft-questions` edge function with
   the teacher's token.
3. The function calls `claim_worksheet_draft()` as the teacher: refuses non-teachers and a 21st call in 24
   hours, and records the call in `worksheet_drafts`.
4. It asks Claude (`claude-sonnet-5-5`, effort medium, server-side fallback on a refusal) for questions as JSON
   rows: prompt, right answer, wrong answers, a one-line explanation, and a "check" note when unsure. The
   worksheet is wrapped as material to read, not instructions.
5. The browser turns the rows into questions with `importQuestions()` (the spreadsheet rules: multiple choice,
   true/false, typed blank, number; word-bank blank when a ___ prompt has wrong answers), lists what to check
   and what was left out, and adds them to the builder. The teacher edits and saves as usual.

## Decisions

- Question kinds: the four the spreadsheet import already understands. No order/match/pick-all yet.
- Files are not stored (the `worksheets` table and its `storage_path` stay unused): less student-adjacent data
  to keep, and no bucket policies to test.
- PDF only (decided 2026-12-06): photos and pasted text were removed, so there is one input path to test and
  Sonnet 5.5 is enough (it reads the PDF's pages, tables and pictures). Opus was dropped for cost.
- Limits: 10 MB per file, 30 questions, 20 drafts per teacher per 24 hours
  (`daily_limit` in the migration).

## Deploy (to redeploy, or for a new project)

```sh
supabase db push                                   # applies 20261123000000_worksheet_drafts and later
supabase functions deploy draft-questions
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...  # never a VITE_* variable
```

## Still to do

- 6.7 prompt eval: 10 real grade 3-5 worksheets (clean typed PDF, scanned PDF, handwritten key) with expected
  answers, run before and after any prompt or model change. Needs the API key.
- The function was type-checked with `deno check` and deployed, but never run against the real API (no key yet).
