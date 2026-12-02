-- When each student first met each game's goal (context/game-design.md §9), so "Completed" means
-- "met the goal" everywhere teachers see a status, not just "played".
--
--   play_meets_goal(play, game)   The goal rule in one place: a finished, scored (non-practice) play
--                                 meets a finish goal when it answered at least goal_finish_percent of
--                                 the questions, and a percent goal when score * 100 >= goal_percent * N.
--                                 Internal: only the functions below call it.
--   game_goal_status(game)        As before, now built on play_meets_goal, and a game for some students
--                                 (student_ids) lists only them.
--   class_goal_progress(class)    One row per game and student who met the goal: met_at is when the
--                                 first play that met it finished. The app compares it with the due date
--                                 (Completed / Late) and shows "Goal not met yet" for students who played
--                                 without meeting it. Teachers see their class; students see themselves.

create function public.play_meets_goal(play public.play_sessions, game public.game_instances)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((
    select play.completed_at is not null
      and play.practice_ids is null
      and q.questions > 0
      and case
        when game.goal_percent is null then a.answered * 100 >= game.goal_finish_percent * q.questions
        else play.score * 100 >= game.goal_percent * q.questions
      end
    from (
      select jsonb_array_length(gc.question_set -> 'questions') as questions
      from public.game_content gc
      where gc.id = play.content_id
    ) q
    cross join (
      select count(*)::integer as answered from public.play_answers pa where pa.session_id = play.id
    ) a
  ), false);
$$;

revoke execute on function public.play_meets_goal(public.play_sessions, public.game_instances)
  from public, anon, authenticated;

create or replace function public.game_goal_status(game_id uuid)
returns table (student_id uuid, goal_met boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    cm.student_id,
    exists (
      select 1
      from public.play_sessions ps
      where ps.game_instance_id = gi.id
        and ps.student_id = cm.student_id
        and public.play_meets_goal(ps, gi)
    )
  from public.game_instances gi
  join public.class_members cm on cm.class_id = gi.class_id
  where gi.id = game_goal_status.game_id
    and (gi.student_ids is null or cm.student_id = any (gi.student_ids))
    and (public.teaches_class(gi.class_id) or cm.student_id = (select auth.uid()))
  order by cm.student_id;
$$;

create function public.class_goal_progress(class_id uuid)
returns table (game_id uuid, student_id uuid, met_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select gi.id, cm.student_id, min(ps.completed_at)
  from public.game_instances gi
  join public.class_members cm on cm.class_id = gi.class_id
  join public.play_sessions ps on ps.game_instance_id = gi.id and ps.student_id = cm.student_id
  where gi.class_id = class_goal_progress.class_id
    and (gi.student_ids is null or cm.student_id = any (gi.student_ids))
    and (public.teaches_class(gi.class_id) or cm.student_id = (select auth.uid()))
    and public.play_meets_goal(ps, gi)
  group by gi.id, cm.student_id;
$$;

revoke execute on function public.class_goal_progress(uuid) from public, anon;
grant execute on function public.class_goal_progress(uuid) to authenticated;
