-- Availability window and attempt limit for a game (backlog 10 and 11).
-- opens_at / closes_at: null means no limit. A close time on the due date is "lock after due date".
-- max_attempts: finished plays a student may have, null means unlimited.
-- Practice of missed questions (only_ids) is never limited: it is excluded from results anyway.
-- Existing policies already let teachers set the columns and students read them.

alter table public.game_instances
  add column opens_at timestamptz,
  add column closes_at timestamptz,
  add column max_attempts smallint,
  add constraint game_instances_window check (opens_at is null or closes_at is null or opens_at < closes_at),
  add constraint game_instances_max_attempts check (max_attempts between 1 and 20);

create or replace function public.start_play(game_id uuid, only_ids text[] default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  game public.game_instances;
  question_count integer;
  new_session uuid;
begin
  select * into game from public.game_instances gi where gi.id = game_id;
  if not found or not public.game_is_mine(game.id) then
    raise exception 'Game not found.';
  end if;

  if only_ids is null then
    if game.opens_at is not null and now() < game.opens_at then
      raise exception 'This game is not open yet.';
    end if;
    if game.closes_at is not null and now() >= game.closes_at then
      raise exception 'This game is closed.';
    end if;
    -- ponytail: counts finished plays, so plays started together can each finish; check in finish_play too if that matters.
    if game.max_attempts is not null and (
      select count(*) from public.play_sessions ps
      where ps.game_instance_id = game.id and ps.student_id = (select auth.uid())
        and ps.practice_ids is null and ps.completed_at is not null
    ) >= game.max_attempts then
      raise exception 'No tries left for this game.';
    end if;
  end if;

  select count(*) into question_count
  from public.game_content gc
  cross join lateral jsonb_array_elements(gc.question_set -> 'questions') as q (elem)
  where gc.id = game.content_id
    and (only_ids is null or q.elem ->> 'id' = any (only_ids));
  if question_count = 0 then
    raise exception 'Game not found.';
  end if;

  insert into public.play_sessions (game_instance_id, student_id, content_id, total, practice_ids)
  values (game.id, (select auth.uid()), game.content_id, question_count, only_ids)
  returning id into new_session;

  return new_session;
end;
$$;
