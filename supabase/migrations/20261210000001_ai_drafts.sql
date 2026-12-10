-- AI worksheet drafts: where a saved question came from, and a log of every AI provider call.
--
-- teacher_questions.source: 'ai' when the question was drafted by AI from a worksheet (and kept by
-- the teacher, edited or not), 'teacher' otherwise. Fixed once saved (the update grant below stays
-- on labels and sharing), so a later bank review can tell AI-drafted questions apart.
--
-- ai_calls: one row per call draft-questions makes (provider, model, game, outcome, time, tokens).
-- No personal data (no teacher id, no worksheet text). Only the service role reads and writes it:
-- the function uses it for each provider's daily cap, and developers for usage and quality.

alter table public.teacher_questions
  add column source text not null default 'teacher' check (source in ('teacher', 'ai'));

create table public.ai_calls (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  provider text not null check (char_length(provider) between 1 and 40),
  model text not null check (char_length(model) between 1 and 100),
  -- The game the draft was for (a game_template value), or null for any game.
  template text check (char_length(template) <= 40),
  outcome text not null check (
    outcome in ('ok', 'busy', 'not-set-up', 'bad-input', 'blocked', 'incomplete', 'failed')
  ),
  http_status smallint,
  duration_ms integer not null check (duration_ms >= 0),
  questions smallint check (questions >= 0),
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0)
);

-- Today's calls per provider (the daily caps), newest first.
create index ai_calls_provider_created_idx on public.ai_calls (provider, created_at desc);
create index ai_calls_created_idx on public.ai_calls (created_at desc);

alter table public.ai_calls enable row level security;
-- No policies, and no grants: teachers and students can't see or write the log.
revoke all on public.ai_calls from anon, authenticated;

-- purge_old_data: as in 20261202000001_student_privacy.sql, and the call log after 180 days.
create or replace function public.purge_old_data()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.client_errors where created_at < now() - interval '90 days';
  delete from public.worksheet_drafts where created_at < now() - interval '30 days';
  delete from public.ai_calls where created_at < now() - interval '180 days';
  -- Only needed to check answer times while a play is going on.
  delete from public.play_question_starts qs
  using public.play_sessions ps
  where ps.id = qs.session_id and ps.completed_at < now() - interval '30 days';
$$;
revoke execute on function public.purge_old_data() from public, anon, authenticated;
