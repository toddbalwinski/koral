-- Labels on a teacher's question sets (subject and tags), and each teacher's own question bank,
-- whose questions they can share with other teachers. Both are teacher-only: labels are columns
-- (not question_set JSON, which get_game_for_play passes to students) and saved questions carry
-- answer keys, so students never read teacher_questions.

-- Up to five tags, each 1-24 characters with no leading or trailing spaces.
create function public.valid_tags(tags text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select cardinality(tags) <= 5
    and coalesce((select bool_and(char_length(t) between 1 and 24 and t = btrim(t)) from unnest(tags) as t), true)
$$;

alter table public.game_content
  add column subject text check (subject in ('math', 'reading', 'science', 'social-studies')),
  add column tags text[] not null default '{}' check (public.valid_tags(tags));

-- Sets a question set's subject and tags. Teachers can't update game_content directly
-- (save_question_set versions it), so labels go through here; an old version can't be labelled.
create function public.label_question_set(content_id uuid, new_subject text, new_tags text[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
begin
  update public.game_content gc
  set subject = new_subject, tags = coalesce(new_tags, '{}')
  where gc.id = content_id and gc.teacher_id = (select auth.uid()) and gc.archived_at is null;
  if not found then
    raise exception 'Question set not found.';
  end if;
end;
$$;
revoke execute on function public.label_question_set(uuid, text, text[]) from public, anon;
grant execute on function public.label_question_set(uuid, text, text[]) to authenticated;

-- Same as before, except a new version keeps the set's subject and tags.
create or replace function public.save_question_set(content_id uuid, new_title text, new_question_set jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  existing public.game_content;
  new_id uuid;
begin
  select * into existing
  from public.game_content gc
  where gc.id = content_id and gc.teacher_id = (select auth.uid())
  for update;
  if not found then
    raise exception 'Question set not found.';
  end if;
  if existing.archived_at is not null then
    raise exception 'These questions were changed somewhere else. Reload and try again.';
  end if;

  if not exists (select 1 from public.play_sessions ps where ps.content_id = existing.id) then
    update public.game_content gc
    set title = new_title, question_set = new_question_set
    where gc.id = existing.id;
    return existing.id;
  end if;

  insert into public.game_content (teacher_id, worksheet_id, title, question_set, subject, tags)
  values (existing.teacher_id, existing.worksheet_id, new_title, new_question_set, existing.subject, existing.tags)
  returning id into new_id;

  update public.game_instances gi set content_id = new_id where gi.content_id = existing.id;
  update public.game_content gc set archived_at = now() where gc.id = existing.id;

  return new_id;
end;
$$;

-- A teacher's own bank: questions saved from their sets (one Question as JSON, validated by the
-- app's parseQuestionSet). Shared questions are readable by every teacher, never by students.
create table public.teacher_questions (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  question jsonb not null check (
    jsonb_typeof(question) = 'object' and char_length(question ->> 'prompt') between 1 and 200
    and pg_column_size(question) <= 8192
  ),
  grade_level smallint check (grade_level between 3 and 5),
  subject text check (subject in ('math', 'reading', 'science', 'social-studies')),
  tags text[] not null default '{}' check (public.valid_tags(tags)),
  shared boolean not null default false,
  created_at timestamptz not null default now()
);

create index teacher_questions_teacher_id_idx on public.teacher_questions (teacher_id, created_at desc);
create index teacher_questions_shared_idx on public.teacher_questions (created_at desc) where shared;

alter table public.teacher_questions enable row level security;

create policy "Teachers read their own and shared questions" on public.teacher_questions
  for select to authenticated
  using (teacher_id = (select auth.uid()) or (shared and public.is_teacher()));
create policy "Teachers save questions" on public.teacher_questions
  for insert to authenticated
  with check (teacher_id = (select auth.uid()) and public.is_teacher());
create policy "Teachers relabel or share their questions" on public.teacher_questions
  for update to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));
create policy "Teachers delete their questions" on public.teacher_questions
  for delete to authenticated
  using (teacher_id = (select auth.uid()));

-- A saved question's content doesn't change (save a new one instead); its labels and sharing do.
revoke all on public.teacher_questions from anon;
revoke update on public.teacher_questions from authenticated;
grant update (grade_level, subject, tags, shared) on public.teacher_questions to authenticated;

-- At most 2000 saved questions per teacher.
create function public.teacher_questions_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.teacher_questions tq where tq.teacher_id = new.teacher_id) >= 2000 then
    raise exception 'Your question bank is full (2000 questions). Delete some first.';
  end if;
  return new;
end;
$$;
create trigger teacher_questions_cap before insert on public.teacher_questions
  for each row execute function public.teacher_questions_cap();
