-- Reef Runner lives, endless rounds, and streak bonus.
--
--   game_instances.lives    wrong answers a student can make before the game ends;
--                           null means off (a wrong answer never ends the game)
--   game_instances.endless  after the last question, start again (round 1, 2, ...)
--                           until the lives run out
--   play_answers.round      which time through the questions; each question is graded
--                           once per round
--   submit_answer(..., round_number)
--                           Reef Runner adds a streak bonus on top of the usual points
--                           (1000, or 500-1000 with the speed bonus): +500 for each answer
--                           already in the current streak, up to +2000. Mirrored in
--                           src/lib/scoring.ts.
--   class_leaderboard       ranks Reef Runner games by points, like speed-bonus games.
--
-- Lives, endless, and the streak bonus only apply to Reef Runner; other templates
-- ignore them. score stays "right answers" so class results keep their meaning.
-- Builds on 20261026000000_speed_bonus_and_timer.sql: speed bonus, timeouts, and
-- practice plays work as before.

-- game_instances -----------------------------------------------------------

alter table public.game_instances
  add column lives smallint check (lives between 1 and 5),
  add column endless boolean not null default false,
  -- An endless game with no lives could never end.
  add constraint game_instances_endless_needs_lives check (not endless or lives is not null);

-- play_answers -------------------------------------------------------------

alter table public.play_answers
  add column round smallint not null default 0 check (round between 0 and 999),
  drop constraint play_answers_pkey,
  add primary key (session_id, question_id, round);

-- RPCs ---------------------------------------------------------------------

-- get_game_for_play: also returns lives and endless.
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
  lives smallint,
  endless boolean,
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
    gi.lives,
    gi.endless,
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

-- submit_answer: adds round_number (default 0, so current callers keep working), Reef
-- Runner lives, and the Reef Runner streak bonus. A repeat call for the same question
-- and round stores nothing and returns the original result.
drop function public.submit_answer(uuid, text, integer, integer);
create function public.submit_answer(
  session_id uuid,
  question_id text,
  chosen_index integer,
  elapsed_ms integer default null,
  round_number integer default 0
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
  reef_runner boolean;
  question jsonb;
  answer_index integer;
  previous public.play_answers;
  window_ms integer;
  lowest_choice integer;
  last_wrong timestamptz;
  streak integer;
begin
  -- Lock the session so answers and finish_play() for one play run one at a time.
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
  -- Compared as text so this function doesn't depend on the enum value at creation.
  reef_runner := game.template::text = 'reef-runner';

  if round_number is null
    or round_number < 0
    or round_number > 999
    or (round_number > 0 and not (reef_runner and game.endless))
  then
    raise exception 'That round is not in this game.';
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
  where pa.session_id = session_id and pa.question_id = question_id and pa.round = round_number;
  if found then
    is_correct := previous.is_correct;
    recorded_index := previous.chosen_index;
    points := previous.points;
    return next;
    return;
  end if;

  if reef_runner and game.lives is not null and (
    select count(*) from public.play_answers pa where pa.session_id = session_id and not pa.is_correct
  ) >= game.lives then
    raise exception 'No lives left.';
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

  if reef_runner and is_correct then
    -- Right answers since the last wrong one. The session lock keeps answers in order.
    select max(pa.answered_at) into last_wrong
    from public.play_answers pa
    where pa.session_id = session_id and not pa.is_correct;
    select count(*) into streak
    from public.play_answers pa
    where pa.session_id = session_id and pa.answered_at > coalesce(last_wrong, '-infinity');
    points := points + 500 * least(streak, 4);
  end if;

  insert into public.play_answers (session_id, question_id, round, chosen_index, is_correct, points)
  values (session_id, question_id, round_number, chosen_index, is_correct, points);
  return next;
end;
$$;

revoke execute on function public.submit_answer(uuid, text, integer, integer, integer)
  from public, anon;
grant execute on function public.submit_answer(uuid, text, integer, integer, integer)
  to authenticated;

-- finish_play: as before, except an endless play that answered more than the question
-- count gets that many as its total (score can't exceed total). Unanswered questions
-- still count as wrong. Calling it again returns the same row.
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
    total = greatest(ps.total, answers.answered),
    score = answers.correct,
    points = answers.points,
    completed_at = greatest(now(), ps.started_at)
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
  return play;
end;
$$;

-- class_leaderboard: Reef Runner games rank by points, like speed-bonus games.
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

revoke execute on function public.class_leaderboard(uuid) from public, anon;
grant execute on function public.class_leaderboard(uuid) to authenticated;
