-- The class reef (context/game-design.md §11): a shared picture on the class page that grows from
-- everyone's stars.
--
--   reef stars   sum over current class members and the class's games of each student's best
--                stars on that game (non-practice plays only)
--   average      reef stars / max(students, 1), so small and large classes grow at the same pace
--   items        unlock when the average reaches 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15
--
-- classes.reef_unlocked keeps the highest count reached and is only ever raised (by finish_play),
-- so a student leaving or joining never takes anything away. classes.reef_enabled lets a teacher
-- hide the reef (default on). Mirrored by src/lib/reef.ts.

alter table public.classes
  add column reef_enabled boolean not null default true,
  add column reef_unlocked smallint not null default 0 check (reef_unlocked between 0 and 12);

-- Each current member's best stars on each of the class's games, summed, over the member count.
create function public.class_reef_average(target_class uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(best.stars), 0)::numeric
    / greatest((select count(*) from public.class_members m where m.class_id = target_class), 1)
  from (
    select max(ps.stars) as stars
    from public.play_sessions ps
    join public.game_instances gi on gi.id = ps.game_instance_id
    join public.class_members cm on cm.class_id = gi.class_id and cm.student_id = ps.student_id
    where gi.class_id = target_class and ps.practice_ids is null and ps.stars is not null
    group by ps.student_id, ps.game_instance_id
  ) as best;
$$;

-- How many of the 12 items an average unlocks.
create function public.reef_items_for(average numeric)
returns smallint
language sql
immutable
set search_path = ''
as $$
  select count(*)::smallint
  from unnest(array[0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15]::numeric[]) as threshold
  where average >= threshold;
$$;

-- Internal: only finish_play and class_reef use these.
revoke execute on function public.class_reef_average(uuid) from public, anon, authenticated;
revoke execute on function public.reef_items_for(numeric) from public, anon, authenticated;

-- The reef for the class page: items unlocked and the class average (no per-student data).
-- Students in the class and its teacher only.
create function public.class_reef(target_class uuid)
returns table (unlocked smallint, average numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select c.reef_unlocked, round(public.class_reef_average(c.id), 2)
  from public.classes c
  where c.id = target_class and (public.in_class(c.id) or public.teaches_class(c.id));
$$;

revoke execute on function public.class_reef(uuid) from public, anon;
grant execute on function public.class_reef(uuid) to authenticated;

-- finish_play: as in 20261105000001_coins_ledger.sql, plus raising the class reef at the end.
create or replace function public.finish_play(session_id uuid)
returns public.play_sessions
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  play public.play_sessions;
  game public.game_instances;
  questions integer;
  target integer;
  earned smallint;
begin
  select * into play from public.play_sessions ps where ps.id = session_id for update;
  if not found or play.student_id <> (select auth.uid()) then
    raise exception 'Play session not found.';
  end if;
  if play.completed_at is not null then
    return play;
  end if;

  update public.play_sessions ps
  set
    total = greatest(ps.total, answers.answered),
    score = answers.correct,
    points = answers.points,
    -- The actual moment (not the transaction start), so plays finished in one transaction
    -- still have an order for play_rewards' previous best.
    completed_at = greatest(clock_timestamp(), ps.started_at)
  from (
    select
      count(*)::integer as answered,
      count(*) filter (where pa.is_correct)::integer as correct,
      coalesce(sum(pa.points), 0)::integer as points
    from public.play_answers pa
    where pa.session_id = session_id
  ) as answers
  where ps.id = play.id
  returning ps.* into play;

  if play.practice_ids is not null then
    return play;
  end if;

  select * into game from public.game_instances gi where gi.id = play.game_instance_id;
  select jsonb_array_length(gc.question_set -> 'questions') into questions
  from public.game_content gc
  where gc.id = play.content_id;

  -- Integer comparisons, so exact thresholds count (same as src/lib/stars.ts).
  if game.template::text = 'reef-runner' and game.endless then
    target := game.endless_star_rounds * questions;
    earned := case
      when target <= 0 then 0
      when play.score >= target then 3
      when play.score * 2 >= target then 2
      when play.score * 4 >= target then 1
      else 0
    end;
  else
    earned := case
      when questions <= 0 then 0
      when play.score >= questions then 3
      when play.score * 100 >= 80 * questions then 2
      when play.score * 100 >= 50 * questions then 1
      else 0
    end;
  end if;

  update public.play_sessions ps set stars = earned where ps.id = play.id returning ps.* into play;

  insert into public.coin_ledger (student_id, game_id, session_id, amount, reason, question_id)
  select distinct play.student_id, play.game_instance_id, play.id, 10, 'first_correct'::public.coin_reason,
    pa.question_id
  from public.play_answers pa
  where pa.session_id = play.id and pa.is_correct
  on conflict (student_id, game_id, question_id) where reason = 'first_correct' do nothing;

  insert into public.coin_ledger (student_id, game_id, session_id, amount, reason, star_level)
  select play.student_id, play.game_instance_id, play.id, 5, 'star_milestone'::public.coin_reason,
    level::smallint
  from generate_series(1, earned) as level
  on conflict (student_id, game_id, star_level) where reason = 'star_milestone' do nothing;

  -- The class reef only grows: raise the class's unlocked items to what its average now earns.
  update public.classes c
  set reef_unlocked = greatest(c.reef_unlocked, public.reef_items_for(public.class_reef_average(c.id)))
  where c.id = game.class_id;

  return play;
end;
$$;
