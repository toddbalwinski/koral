-- Student names and data (audit 2026-12-02, known-issues "Privacy / COPPA review").
--
-- Names
--   * Classmates see "First L." (or "A classmate" when the teacher flagged the name) on the leaderboard,
--     reef and reef world, never the full account name. Teachers see full names on their roster.
--   * A teacher can rename a student (the name is then locked) or flag a name: it is hidden from
--     classmates and the student is asked to choose a new one, which clears the flag.
--   * Names are 1-40 letters once changed, with spaces tidied; a locked name can't be changed by the student.
-- Data
--   * delete_student_data(): a teacher removes a student from a class and deletes everything the student
--     did in it; when the student is then in no class at all, the whole account is deleted.
--   * delete_my_account(): deletes the caller's account and everything that belongs to it.
--   * purge_old_data(): retention (error reports 90 days, question timings and draft records 30 days);
--     scheduled daily with pg_cron where it is available.

-- Names ------------------------------------------------------------------------------------------------

alter table public.profiles
  add column name_flagged boolean not null default false,
  add column name_locked boolean not null default false;

-- What classmates see. Mirrored by classmateName() in src/lib/names.ts.
create function public.classmate_name(full_name text, flagged boolean)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when flagged or coalesce(trim(full_name), '') = '' then 'A classmate'
    else split_part(regexp_replace(trim(full_name), '\s+', ' ', 'g'), ' ', 1)
      || case
        when split_part(regexp_replace(trim(full_name), '\s+', ' ', 'g'), ' ', 2) <> ''
          then ' ' || left(split_part(regexp_replace(trim(full_name), '\s+', ' ', 'g'), ' ', 2), 1) || '.'
        else ''
      end
  end;
$$;

-- Every name change goes through here: tidy and check it; a student can't change a locked name, and
-- choosing a new name clears a flag.
create function public.guard_profile_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.display_name is not distinct from old.display_name then
    return new;
  end if;
  new.display_name := regexp_replace(trim(coalesce(new.display_name, '')), '\s+', ' ', 'g');
  if char_length(new.display_name) not between 1 and 40 then
    raise exception 'A name needs 1 to 40 letters.';
  end if;
  if old.id = (select auth.uid()) then
    if old.name_locked then
      raise exception 'Your teacher has set your name.';
    end if;
    new.name_flagged := false;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_name
  before update of display_name on public.profiles
  for each row execute function public.guard_profile_name();

create function public.rename_student(student uuid, new_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_my_student(student) then
    raise exception 'Only this student''s teacher can change their name.';
  end if;
  update public.profiles
  set display_name = new_name, name_locked = true, name_flagged = false
  where id = student;
end;
$$;

-- Flagging hides the name and lets the student choose again (it unlocks a name the teacher set).
create function public.flag_student_name(student uuid, flagged boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_my_student(student) then
    raise exception 'Only this student''s teacher can flag their name.';
  end if;
  update public.profiles
  set name_flagged = flagged, name_locked = name_locked and not flagged
  where id = student;
end;
$$;

revoke execute on function public.rename_student(uuid, text) from public, anon;
revoke execute on function public.flag_student_name(uuid, boolean) from public, anon;
grant execute on function public.rename_student(uuid, text) to authenticated;
grant execute on function public.flag_student_name(uuid, boolean) to authenticated;

-- class_leaderboard: as in 20261029000001_reef_runner_lives_endless_streak.sql, with classmate_name().
create or replace function public.class_leaderboard(game_id uuid)
returns table (student_name text, score integer, total integer, points integer, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.classmate_name(p.display_name, p.name_flagged),
    best.score,
    best.total,
    coalesce(best.points, 0),
    best.student_id = (select auth.uid())
  from public.game_instances gi
  join public.classes c on c.id = gi.class_id
  cross join lateral (
    select distinct on (ps.student_id)
      ps.student_id, ps.score, ps.total, ps.points, ps.completed_at
    from public.play_sessions ps
    where ps.game_instance_id = gi.id
      and ps.completed_at is not null
      and ps.practice_ids is null
    order by
      ps.student_id,
      case
        when gi.speed_bonus or gi.template::text = 'reef-runner' then coalesce(ps.points, 0)
        else ps.score::numeric / ps.total
      end desc,
      ps.completed_at
  ) best
  join public.profiles p on p.id = best.student_id
  where gi.id = game_id
    and c.leaderboard_enabled
    and (public.in_class(gi.class_id) or public.teaches_class(gi.class_id))
  order by
    case
      when gi.speed_bonus or gi.template::text = 'reef-runner' then coalesce(best.points, 0)
      else best.score::numeric / best.total
    end desc,
    best.completed_at
  limit 10;
$$;

-- class_reef_items: as in 20261112000003_learning_rewards.sql, with classmate_name() (the reef can be
-- on a projector, so the teacher's view uses it too).
create or replace function public.class_reef_items(target_class uuid)
returns table (
  id uuid,
  item_id text,
  x smallint,
  y smallint,
  level smallint,
  added_by text,
  mine boolean,
  spent integer,
  plot_id text,
  changed_at timestamptz,
  cheers integer,
  cheered_today boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select ri.id, ri.item_id, ri.x, ri.y, ri.level,
    case when p.id is not null then public.classmate_name(p.display_name, p.name_flagged) end,
    ri.owner_id is not distinct from (select auth.uid()),
    coalesce((select -sum(cl.amount) from public.coin_ledger cl where cl.reef_item_id = ri.id), 0)::integer,
    ri.plot_id, ri.changed_at,
    (select count(*) from public.reef_cheers rc where rc.reef_item_id = ri.id)::integer,
    exists (
      select 1 from public.reef_cheers rc
      where rc.reef_item_id = ri.id and rc.student_id = (select auth.uid()) and rc.cheered_on = current_date
    )
  from public.reef_items ri
  left join public.profiles p on p.id = ri.owner_id
  where ri.class_id = target_class
    and (public.in_class(target_class) or public.teaches_class(target_class))
  order by ri.created_at;
$$;

-- class_avatars: as in 20261111000009_reef_world.sql, with classmate_name() (name tags in the world).
create or replace function public.class_avatars(target_class uuid)
returns table (student_id uuid, display_name text, species text, colour text, pattern text, accessory text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.student_id, public.classmate_name(p.display_name, p.name_flagged),
    a.species, a.colour, a.pattern, a.accessory
  from public.class_members cm
  join public.student_avatars a on a.student_id = cm.student_id
  join public.profiles p on p.id = cm.student_id
  where cm.class_id = target_class
    and (public.in_class(target_class) or public.teaches_class(target_class));
$$;

-- Deleting data ----------------------------------------------------------------------------------------

-- Returns true when the student was in no other class, so their whole account was deleted.
create function public.delete_student_data(target_class uuid, student uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.teaches_class(target_class) then
    raise exception 'Only the class''s teacher can delete a student''s data.';
  end if;
  if not exists (
    select 1 from public.class_members where class_id = target_class and student_id = student
  ) then
    raise exception 'That student is not in this class.';
  end if;

  -- Plays take their answers, question timings and review records with them.
  delete from public.play_sessions ps
  using public.game_instances gi
  where gi.id = ps.game_instance_id and gi.class_id = target_class and ps.student_id = student;
  delete from public.review_items ri
  using public.game_instances gi
  where gi.id = ri.game_id and gi.class_id = target_class and ri.student_id = student;
  delete from public.reef_cheers rc
  using public.reef_items i
  where i.id = rc.reef_item_id and i.class_id = target_class and rc.student_id = student;
  -- What they built stays in the class reef, with no name on it.
  update public.reef_items set owner_id = null where class_id = target_class and owner_id = student;
  delete from public.reef_starter_claims where class_id = target_class and student_id = student;
  delete from public.reef_last_seen where class_id = target_class and student_id = student;
  delete from public.class_members where class_id = target_class and student_id = student;

  if not exists (select 1 from public.class_members where student_id = student) then
    delete from auth.users where id = student; -- cascades to the profile and everything else
    return true;
  end if;
  return false;
end;
$$;

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first.';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke execute on function public.delete_student_data(uuid, uuid) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_student_data(uuid, uuid) to authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- Retention --------------------------------------------------------------------------------------------

create function public.purge_old_data()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.client_errors where created_at < now() - interval '90 days';
  delete from public.worksheet_drafts where created_at < now() - interval '30 days';
  -- Only needed to check answer times while a play is going on.
  delete from public.play_question_starts qs
  using public.play_sessions ps
  where ps.id = qs.session_id and ps.completed_at < now() - interval '30 days';
$$;
revoke execute on function public.purge_old_data() from public, anon, authenticated;

-- Daily at 03:15 UTC on Supabase (pg_cron); plain Postgres (CI) has no pg_cron and skips this.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('koral-purge-old-data', '15 3 * * *', 'select public.purge_old_data()');
  end if;
end $$;
