# Developer admin dashboard (plan, not built)

A page only Koral's developers can open, to watch AI drafting (usage and failures per provider), classroom errors,
and the health of the platform, and to review AI-drafted questions before promoting good ones to the shared bank.
Written 2026-12-10, after `ai-worksheet-drafts` (which added the `ai_calls` log and `teacher_questions.source`).

## Principles

- **Admin is not a role a user can choose.** `profiles.role` stays teacher/student; admins are a separate list that
  only the database owner edits (SQL editor or a migration), never the app.
- **Read through functions, not tables.** Every admin read is a `security definer` function that first checks
  `public.is_admin()`; no RLS policy on student tables gains an admin branch. That keeps every existing policy and
  test as it is.
- **Aggregates over people.** Counts and rates, not student names or answers. Where a row must be shown (a question
  to review, an error), show the minimum (no student names; teacher ids, not emails).
- **Read-only first.** Provider keys and caps stay Supabase function secrets set with the CLI; the dashboard shows
  them, it doesn't change them.

## Steps

1. **Who is an admin** (migration `<timestamp>_admins.sql`):
   - `create table public.admins (user_id uuid primary key references auth.users on delete cascade, added_at timestamptz not null default now())`,
     RLS on, no policies, `revoke all ... from anon, authenticated`.
   - `create function public.is_admin() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;` granted to
     `authenticated` only.
   - Add each developer by hand: `insert into public.admins (user_id) select id from auth.users where email = '...';`
   - behaviors.sql: a teacher and a student get `is_admin() = false` and can't read `admins`.
2. **Admin read functions** (same migration or the next), each starting with
   `if not public.is_admin() then raise exception 'Not allowed'; end if;`:
   - `admin_ai_usage(days int)`: per day and provider, calls by outcome, median and p95 `duration_ms`, questions,
     tokens (from `ai_calls`); plus today's count against each cap.
   - `admin_ai_failures(limit int)`: the latest non-ok calls (provider, model, game, outcome, status, time).
   - `admin_errors(limit int)`: the latest `client_errors` (message, url, time; user id, not name).
   - `admin_overview()`: counts of teachers, students, classes, games by template, plays this week, worksheet drafts
     today, AI questions saved (`teacher_questions where source = 'ai'`) and how many were shared.
   - `admin_ai_questions(limit int)`: AI-drafted saved questions to review (question JSON, grade, subject, tags,
     shared), newest first.
   - Each one has a behaviors.sql check that a non-admin gets "Not allowed".
3. **Promote a question to the shared bank** (optional, once review works): `admin_promote_question(id uuid, slug text,
topic text)` copies a `teacher_questions` row into `question_bank` (grade, subject, topic, prompt, choices,
   answer). The bank only holds multiple-choice and number questions today (`question_bank_shape`), so either
   promote only those or first extend the bank's shape (a migration plus the bank build script). Record who promoted
   what (an `admin_actions` log table) so the bank's provenance is known.
4. **The page** (`src/app/pages/AdminPage.tsx`):
   - A lazy route `/admin` in `App.tsx` (its own chunk, like the other pages; never imported eagerly), not linked from
     any menu. On load it calls `is_admin()`; anyone else gets the normal "not found" screen.
   - `src/lib/adminApi.ts` wraps the RPCs (typed from the regenerated `database.types.ts`).
   - Sections: AI usage (a chart per provider: calls by outcome per day, against the cap), recent AI failures,
     classroom errors, platform counts, and the AI-question review list (with Promote, once step 3 exists).
   - Follow DESIGN.md; reuse the teacher dashboard's cards and tables.
5. **Mock and tests:** add the RPCs to `e2e/supabase-mock.ts` (an `?as=admin` user), a smoke check that `/admin`
   renders for an admin and refuses a teacher, and unit tests for any summarising in `src/lib`.
6. **Deploy:** apply the migration, add the developers to `admins`, deploy the site. Update `architecture.md`
   (tables, functions), `privacy.md` (what admins can see), `status.md` and the changelog.

## Later

- Alerts (an email or a Slack message when a provider's failure rate jumps or a cap is reached) from a scheduled
  edge function reading `admin_ai_usage`.
- Turning a provider off from the dashboard would need the function to read a settings table instead of only
  secrets; keep keys in secrets either way.
