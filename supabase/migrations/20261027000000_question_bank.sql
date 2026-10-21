-- Question bank: labelled, ready-made questions teachers can add to their own sets.
--
-- Rows are seeded by migrations generated from content/question-bank (see
-- scripts/build-question-bank.mjs). Teachers can read them; nobody can change them
-- from the app. Students must not read this table: it contains the answer keys.
-- The shape matches a MultipleChoiceQuestion: prompt, 2-4 choices, answer_index.

create table public.question_bank (
  id uuid primary key default gen_random_uuid(),
  -- Stable id from the content files, so re-running a seed updates rows in place.
  slug text not null unique check (char_length(slug) between 1 and 100),
  grade_level smallint not null check (grade_level between 3 and 5),
  subject text not null check (subject in ('math', 'reading', 'science', 'social-studies')),
  topic text not null check (char_length(topic) between 1 and 80),
  prompt text not null check (char_length(prompt) between 1 and 200),
  choices jsonb not null check (
    jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 4
  ),
  answer_index smallint not null check (answer_index >= 0),
  created_at timestamptz not null default now(),
  check (answer_index < jsonb_array_length(choices))
);

create index question_bank_browse_idx on public.question_bank (grade_level, subject, topic);

alter table public.question_bank enable row level security;

create policy "Teachers read the question bank" on public.question_bank
  for select to authenticated using (public.is_teacher());

revoke insert, update, delete on public.question_bank from anon, authenticated;
revoke all on public.question_bank from anon;
