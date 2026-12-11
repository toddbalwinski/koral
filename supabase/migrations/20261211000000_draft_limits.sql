-- Worksheet draft limits. A teacher may run one draft at a time, 8 an hour and 20 a day; the whole
-- site starts at most 10 a minute, so one busy class can't spend the shared free-tier quota.
-- worksheet_draft_limits() is the one place the numbers live: claim_worksheet_draft() enforces it
-- and worksheet_draft_allowance() shows it to the teacher before they upload.

-- Set by the edge function when a draft comes back (finish_worksheet_draft); a draft with no
-- finish that started under 2 minutes ago is still running.
alter table public.worksheet_drafts add column finished_at timestamptz;

-- The site-wide count looks at the last minute of every teacher's drafts.
create index worksheet_drafts_created_idx on public.worksheet_drafts (created_at);

-- Internal: what a teacher may do now. Not callable by users (it takes any teacher's id).
create function public.worksheet_draft_limits(teacher uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  daily_limit constant integer := 20;
  hourly_limit constant integer := 8;
  site_per_minute constant integer := 10;
  -- The edge function gives up after 95 s; a draft never finished (a crash) frees up after this.
  running_for constant interval := interval '2 minutes';
  used_day integer;
  used_hour integer;
  oldest_day timestamptz;
  oldest_hour timestamptz;
  running timestamptz;
  site integer;
  reason text := null;
  wait_until timestamptz := null;
begin
  select count(*), min(created_at),
         count(*) filter (where created_at > now() - interval '1 hour'),
         min(created_at) filter (where created_at > now() - interval '1 hour')
    into used_day, oldest_day, used_hour, oldest_hour
    from public.worksheet_drafts
    where teacher_id = teacher and created_at > now() - interval '1 day';
  select max(created_at) into running
    from public.worksheet_drafts
    where teacher_id = teacher and finished_at is null and created_at > now() - running_for;
  select count(*) into site
    from public.worksheet_drafts
    where created_at > now() - interval '1 minute';

  if used_day >= daily_limit then
    reason := 'day';
    wait_until := oldest_day + interval '1 day';
  elsif used_hour >= hourly_limit then
    reason := 'hour';
    wait_until := oldest_hour + interval '1 hour';
  elsif running is not null then
    reason := 'running';
    wait_until := running + running_for;
  elsif site >= site_per_minute then
    reason := 'busy';
    wait_until := now() + interval '1 minute';
  end if;

  return jsonb_build_object(
    'allowed', reason is null,
    'reason', reason,
    'retryAfter', case when wait_until is null then 0
                       else greatest(ceil(extract(epoch from wait_until - now())), 1)::integer end,
    'leftToday', greatest(daily_limit - used_day, 0),
    'dailyLimit', daily_limit,
    'leftThisHour', greatest(hourly_limit - used_hour, 0),
    'hourlyLimit', hourly_limit
  );
end;
$$;

revoke execute on function public.worksheet_draft_limits(uuid) from public, anon, authenticated;

-- The calling teacher's allowance, for the upload screen (the claim below still decides).
create function public.worksheet_draft_allowance()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_teacher() then
    raise exception 'Only teachers can draft questions from a worksheet';
  end if;
  return public.worksheet_draft_limits((select auth.uid()));
end;
$$;

revoke execute on function public.worksheet_draft_allowance() from public, anon;
grant execute on function public.worksheet_draft_allowance() to authenticated;

-- "about 3 minutes", "about 2 hours": how long until a limit frees up.
create function public.wait_words(seconds integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when seconds <= 60 then 'a minute'
    when seconds < 3600 then 'about ' || ceil(seconds / 60.0)::integer || ' minutes'
    when seconds < 5400 then 'about an hour'
    else 'about ' || round(seconds / 3600.0)::integer || ' hours'
  end;
$$;

-- Records one draft for the calling teacher, or refuses (SQLSTATE KR429 for a limit, so the edge
-- function answers 429). Returns how many drafts are left today. Same signature as before, so a
-- draft-questions function deployed before this migration keeps working.
create or replace function public.claim_worksheet_draft()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  limits jsonb;
  wait integer;
begin
  if not public.is_teacher() then
    raise exception 'Only teachers can draft questions from a worksheet';
  end if;
  -- One claim at a time per teacher, so two quick clicks can't both slip under a limit.
  perform 1 from public.profiles where id = me for update;
  limits := public.worksheet_draft_limits(me);
  wait := (limits ->> 'retryAfter')::integer;
  case limits ->> 'reason'
    when 'day' then
      raise exception 'Daily worksheet limit reached (% a day). Try again in %.',
        limits ->> 'dailyLimit', public.wait_words(wait) using errcode = 'KR429';
    when 'hour' then
      raise exception 'You can draft % worksheets an hour. Try again in %.',
        limits ->> 'hourlyLimit', public.wait_words(wait) using errcode = 'KR429';
    when 'running' then
      raise exception 'Your last worksheet is still being drafted. Try again when it finishes.'
        using errcode = 'KR429';
    when 'busy' then
      raise exception 'Lots of teachers are drafting right now. Try again in a minute.'
        using errcode = 'KR429';
    else
      null;
  end case;
  insert into public.worksheet_drafts (teacher_id) values (me);
  return (limits ->> 'leftToday')::integer - 1;
end;
$$;

-- The edge function marks a draft done when it comes back, so the teacher can start the next one.
create function public.finish_worksheet_draft(teacher uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.worksheet_drafts set finished_at = now()
  where id = (
    select id from public.worksheet_drafts
    where teacher_id = teacher and finished_at is null and created_at > now() - interval '10 minutes'
    order by created_at desc
    limit 1
  );
$$;

revoke execute on function public.finish_worksheet_draft(uuid) from public, anon, authenticated;
grant execute on function public.finish_worksheet_draft(uuid) to service_role;
