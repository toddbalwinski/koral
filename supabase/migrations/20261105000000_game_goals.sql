-- Game goals and the endless star target (context/game-design.md §9 and §5.2).
--
--   game_instances.goal_percent          null = "finish the game"; otherwise the percent of the
--                                        questions a student must get right (1-100)
--   game_instances.goal_finish_percent   how much of the game a play that ran out of lives must get
--                                        through to count as finished (1-100, default 50); only
--                                        matters for games with lives
--   game_instances.endless_star_rounds   endless games: right answers for 3 stars, in rounds of the
--                                        question set (1-5, default 2); used by the coins work (R2)
--   game_goal_status(game)               per student, whether any finished non-practice play meets
--                                        the game's goal. Computed when read, so a changed goal
--                                        applies to earlier plays at once. Teachers see their whole
--                                        class, students only themselves.
--
-- Mirrored by goalMet() in src/lib/gamePresets.ts. No existing function changes.

alter table public.game_instances
  add column goal_percent smallint
    constraint game_instances_goal_percent_check check (goal_percent between 1 and 100),
  add column goal_finish_percent smallint not null default 50
    constraint game_instances_goal_finish_percent_check check (goal_finish_percent between 1 and 100),
  add column endless_star_rounds smallint not null default 2
    constraint game_instances_endless_star_rounds_check check (endless_star_rounds between 1 and 5);

-- A play meets the goal when, with N questions in its content version:
--   finish goal:  answered * 100 >= goal_finish_percent * N   (answers in every round)
--   percent goal: score * 100 >= goal_percent * N              (right answers in every round)
-- Practice plays and unfinished plays never count.
create function public.game_goal_status(game_id uuid)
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
      join public.game_content gc on gc.id = ps.content_id
      cross join lateral (
        select jsonb_array_length(gc.question_set -> 'questions') as questions
      ) q
      cross join lateral (
        select count(*)::integer as answered
        from public.play_answers pa
        where pa.session_id = ps.id
      ) a
      where ps.game_instance_id = gi.id
        and ps.student_id = cm.student_id
        and ps.completed_at is not null
        and ps.practice_ids is null
        and q.questions > 0
        and case
          when gi.goal_percent is null then a.answered * 100 >= gi.goal_finish_percent * q.questions
          else ps.score * 100 >= gi.goal_percent * q.questions
        end
    )
  from public.game_instances gi
  join public.class_members cm on cm.class_id = gi.class_id
  where gi.id = game_goal_status.game_id
    and (public.teaches_class(gi.class_id) or cm.student_id = (select auth.uid()))
  order by cm.student_id;
$$;

revoke execute on function public.game_goal_status(uuid) from public, anon;
grant execute on function public.game_goal_status(uuid) to authenticated;
