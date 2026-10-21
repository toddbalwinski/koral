-- Optional per-question timer and Kahoot-style speed bonus.
--
--   game_instances.time_limit_seconds   null = no timer. When it runs out the game submits
--                                       chosen_index -1, recorded as a wrong answer.
--   game_instances.speed_bonus          faster correct answers earn more points (500-1000);
--                                       with it off a correct answer is a flat 1000.
--   play_answers.points / play_sessions.points
--   submit_answer(..., elapsed_ms)      the browser reports how long the question took; the
--                                       server clamps it to the time window. Points formula
--                                       is mirrored in src/lib/scoring.ts.
--   class_leaderboard                   ranks by points when the game has a speed bonus.

alter table public.game_instances
  add column speed_bonus boolean not null default false,
  add column time_limit_seconds integer check (time_limit_seconds between 5 and 120);

alter table public.play_answers
  add column points integer not null default 0,
  drop constraint play_answers_chosen_index_check,
  add constraint play_answers_chosen_index_check check (chosen_index between -1 and 3);

alter table public.play_sessions add column points integer;

-- get_game_for_play: also returns the speed bonus and timer settings.
drop function public.get_game_for_play(uuid);
create function public.get_game_for_play(game_id uuid)
returns table (
  title text,
  template public.game_template,
  reveal_answers boolean,
  shuffle_questions boolean,
  shuffle_choices boolean,
  speed_bonus boolean,
  time_limit_seconds integer,
  question_set jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    gi.title,
    gi.template,
    gi.reveal_answers,
    gi.shuffle_questions,
    gi.shuffle_choices,
    gi.speed_bonus,
    gi.time_limit_seconds,
    (gc.question_set - 'questions') || jsonb_build_object(
      'questions',
      (
        select coalesce(jsonb_agg(q.elem - 'answerIndex' order by q.ord), '[]'::jsonb)
        from jsonb_array_elements(gc.question_set -> 'questions') with ordinality as q (elem, ord)
      )
    )
  from public.game_instances gi
  join public.game_content gc on gc.id = gi.content_id
  where gi.id = game_id and public.in_class(gi.class_id);
$$;

revoke execute on function public.get_game_for_play(uuid) from public, anon;
grant execute on function public.get_game_for_play(uuid) to authenticated;

-- submit_answer: adds elapsed_ms, timeouts (chosen_index -1, only for timed games) and points.
drop function public.submit_answer(uuid, text, integer);
create function public.submit_answer(
  session_id uuid,
  question_id text,
  chosen_index integer,
  elapsed_ms integer default null
)
returns table (is_correct boolean, correct_index integer, recorded_index integer, points integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  play public.play_sessions;
  game public.game_instances;
  question jsonb;
  answer_index integer;
  previous public.play_answers;
  window_ms integer;
  lowest_choice integer;
begin
  select * into play from public.play_sessions ps where ps.id = session_id for update;
  if not found or play.student_id <> (select auth.uid()) then
    raise exception 'Play session not found.';
  end if;
  if play.completed_at is not null then
    raise exception 'This game is already finished.';
  end if;
  if play.practice_ids is not null and not (question_id = any (play.practice_ids)) then
    raise exception 'That question is not in this practice round.';
  end if;

  select * into game
  from public.game_instances gi
  where gi.id = play.game_instance_id and public.in_class(gi.class_id);
  if not found then
    raise exception 'Play session not found.';
  end if;

  select q.elem into question
  from public.game_content gc
  cross join lateral jsonb_array_elements(gc.question_set -> 'questions') as q (elem)
  where gc.id = play.content_id and q.elem ->> 'id' = question_id;
  if question is null then
    raise exception 'That question is not in this game.';
  end if;

  answer_index := (question ->> 'answerIndex')::integer;
  correct_index := case when game.reveal_answers then answer_index end;

  select * into previous
  from public.play_answers pa
  where pa.session_id = session_id and pa.question_id = question_id;
  if found then
    is_correct := previous.is_correct;
    recorded_index := previous.chosen_index;
    points := previous.points;
    return next;
    return;
  end if;

  -- -1 means "time ran out" and is only allowed in timed games.
  lowest_choice := case when game.time_limit_seconds is null then 0 else -1 end;
  if chosen_index is null
    or chosen_index >= jsonb_array_length(question -> 'choices')
    or chosen_index < lowest_choice
  then
    raise exception 'That choice is not in this question.';
  end if;

  is_correct := chosen_index = answer_index;
  recorded_index := chosen_index;

  window_ms := coalesce(game.time_limit_seconds, 20) * 1000;
  points := case
    when not is_correct then 0
    when not game.speed_bonus then 1000
    else round(
      1000 * (1 - (least(greatest(coalesce(elapsed_ms, window_ms), 0), window_ms)::numeric
        / window_ms) / 2)
    )::integer
  end;

  insert into public.play_answers (session_id, question_id, chosen_index, is_correct, points)
  values (session_id, question_id, chosen_index, is_correct, points);

  return next;
end;
$$;

revoke execute on function public.submit_answer(uuid, text, integer, integer) from public, anon;
grant execute on function public.submit_answer(uuid, text, integer, integer) to authenticated;

-- finish_play: also totals the points.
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
    score = least(
      ps.total,
      (select count(*) from public.play_answers pa where pa.session_id = ps.id and pa.is_correct)
    ),
    points = (
      select coalesce(sum(pa.points), 0) from public.play_answers pa where pa.session_id = ps.id
    ),
    completed_at = greatest(now(), ps.started_at)
  where ps.id = play.id
  returning * into play;

  return play;
end;
$$;

-- class_leaderboard: ranks by points for speed-bonus games, percent otherwise.
drop function public.class_leaderboard(uuid);
create function public.class_leaderboard(game_id uuid)
returns table (student_name text, score integer, total integer, points integer, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    split_part(trim(p.display_name), ' ', 1)
      || case
        when split_part(trim(p.display_name), ' ', 2) <> ''
          then ' ' || left(split_part(trim(p.display_name), ' ', 2), 1) || '.'
        else ''
      end,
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
      case when gi.speed_bonus then coalesce(ps.points, 0) else ps.score::numeric / ps.total end desc,
      ps.completed_at
  ) best
  join public.profiles p on p.id = best.student_id
  where gi.id = game_id
    and c.leaderboard_enabled
    and (public.in_class(gi.class_id) or public.teaches_class(gi.class_id))
  order by
    case when gi.speed_bonus then coalesce(best.points, 0) else best.score::numeric / best.total end desc,
    best.completed_at
  limit 10;
$$;

revoke execute on function public.class_leaderboard(uuid) from public, anon;
grant execute on function public.class_leaderboard(uuid) to authenticated;
