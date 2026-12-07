-- start_play() counts finished plays, so plays started together could each finish past max_attempts.
-- This trigger checks again as a play finishes, holding a per-student, per-game lock so two finishes
-- at the same moment are counted one after the other. Practice plays are never limited.

create or replace function public.check_tries_on_finish()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  max_tries smallint;
begin
  select gi.max_attempts into max_tries from public.game_instances gi where gi.id = new.game_instance_id;
  if max_tries is null then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.student_id::text || new.game_instance_id::text, 0));
  if (
    select count(*) from public.play_sessions ps
    where ps.game_instance_id = new.game_instance_id and ps.student_id = new.student_id
      and ps.practice_ids is null and ps.completed_at is not null and ps.id <> new.id
  ) >= max_tries then
    raise exception 'No tries left for this game.';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_tries_on_finish() from public, anon, authenticated;

create trigger play_sessions_tries_on_finish
  before update of completed_at on public.play_sessions
  for each row
  when (old.completed_at is null and new.completed_at is not null and new.practice_ids is null)
  execute function public.check_tries_on_finish();
