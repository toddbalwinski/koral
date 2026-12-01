-- Worksheet to questions (upgrade-plan chunk 6): every call to the draft-questions edge function is
-- claimed here first, so only teachers can use it and each teacher gets a daily allowance of API calls.

create table public.worksheet_drafts (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index worksheet_drafts_teacher_day_idx on public.worksheet_drafts (teacher_id, created_at);

alter table public.worksheet_drafts enable row level security;

-- Teachers see their own usage; rows are written only by claim_worksheet_draft().
create policy "Teachers read own worksheet drafts" on public.worksheet_drafts
  for select to authenticated
  using (teacher_id = (select auth.uid()));

-- Records one draft for the calling teacher, or refuses: not a teacher, or the day's allowance is used.
-- Returns how many drafts are left today.
create function public.claim_worksheet_draft()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  daily_limit constant integer := 20;
  used integer;
begin
  if not public.is_teacher() then
    raise exception 'Only teachers can draft questions from a worksheet';
  end if;
  -- One claim at a time per teacher, so two quick clicks can't both slip under the limit.
  perform 1 from public.profiles where id = (select auth.uid()) for update;
  select count(*) into used from public.worksheet_drafts
    where teacher_id = (select auth.uid()) and created_at > now() - interval '1 day';
  if used >= daily_limit then
    raise exception 'Daily worksheet limit reached (% a day). Try again tomorrow.', daily_limit;
  end if;
  insert into public.worksheet_drafts (teacher_id) values ((select auth.uid()));
  return daily_limit - used - 1;
end;
$$;

revoke execute on function public.claim_worksheet_draft() from public, anon;
grant execute on function public.claim_worksheet_draft() to authenticated;
