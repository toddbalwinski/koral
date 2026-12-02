-- Limits on repeated attempts (audit 2026-12-02):
--   1. join_class: at most 10 wrong codes per student in 15 minutes, so class codes can't be guessed
--      by trying many. A wrong code now returns no class (null) instead of raising, because an
--      exception would roll back the record of the attempt; the app shows the same message.
--   2. client_errors: at most 30 reports per user an hour; the rest are dropped quietly.
--   3. release_worksheet_draft: the draft-questions edge function gives a teacher's daily draft
--      back when the Claude call fails. Only the service role (the edge function) may call it,
--      so a teacher can't refund their own drafts and spend API credit without limit.

-- 1. Wrong class codes -----------------------------------------------------------------------------

create table public.join_attempts (
  student_id uuid not null references public.profiles (id) on delete cascade,
  tried_at timestamptz not null default now()
);
create index join_attempts_student_time on public.join_attempts (student_id, tried_at);
-- Written and read only by join_class (security definer); no API access.
alter table public.join_attempts enable row level security;
revoke all on public.join_attempts from anon, authenticated;

create or replace function public.join_class(code text)
returns public.classes
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  target public.classes;
  max_wrong constant integer := 10;
  wrong integer;
begin
  if not exists (select 1 from public.profiles where id = me and role = 'student') then
    raise exception 'Only students can join a class.';
  end if;

  -- One join at a time per student, so parallel guesses can't all slip under the limit.
  perform 1 from public.profiles where id = me for update;
  delete from public.join_attempts where student_id = me and tried_at < now() - interval '1 day';
  select count(*) into wrong from public.join_attempts
    where student_id = me and tried_at > now() - interval '15 minutes';
  if wrong >= max_wrong then
    raise exception 'Too many tries. Wait a few minutes, then check the code with your teacher.';
  end if;

  select * into target from public.classes where join_code = upper(trim(code));
  if not found then
    insert into public.join_attempts (student_id) values (me);
    return null;
  end if;
  -- Closed to new students; someone already in the class rejoining is fine.
  if target.join_locked and not exists (
    select 1 from public.class_members m where m.class_id = target.id and m.student_id = me
  ) then
    raise exception 'This class isn''t taking new students right now. Ask your teacher.';
  end if;

  insert into public.class_members (class_id, student_id)
  values (target.id, me)
  on conflict do nothing;

  return target;
end;
$$;

-- 2. Error reports ------------------------------------------------------------------------------

create index client_errors_user_time on public.client_errors (user_id, created_at);

create function public.limit_client_errors()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.client_errors
    where user_id = new.user_id and created_at > now() - interval '1 hour'
  ) >= 30 then
    return null; -- dropped without an error: the app doesn't wait on reports
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_client_errors() from public, anon, authenticated;

create trigger client_errors_limit
  before insert on public.client_errors
  for each row execute function public.limit_client_errors();

-- 3. Giving back a failed worksheet draft ----------------------------------------------------------

-- Removes the teacher's newest draft from the last 10 minutes (the one the failed call claimed).
create function public.release_worksheet_draft(teacher uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.worksheet_drafts
  where id = (
    select id from public.worksheet_drafts
    where teacher_id = teacher and created_at > now() - interval '10 minutes'
    order by created_at desc
    limit 1
  );
$$;
revoke execute on function public.release_worksheet_draft(uuid) from public, anon, authenticated;
grant execute on function public.release_worksheet_draft(uuid) to service_role;
