-- Per-game shuffle settings, practice plays, and an opt-in class leaderboard.
--
--   game_instances.shuffle_questions / shuffle_choices   applied by the player in the browser
--   play_sessions.practice_ids   non-null = a practice play of just these questions.
--                                Practice plays are never shown to teachers or on leaderboards.
--   classes.leaderboard_enabled  teacher opt-in; off by default
--   class_leaderboard(game)      first name + last initial and best score, top 10

alter table public.game_instances
  add column shuffle_questions boolean not null default false,
  add column shuffle_choices boolean not null default false;

alter table public.play_sessions add column practice_ids text[];

alter table public.classes add column leaderboard_enabled boolean not null default false;

-- get_game_for_play: also returns the shuffle settings (return type changes, so recreate).
drop function public.get_game_for_play(uuid);
create function public.get_game_for_play(game_id uuid)
returns table (
  title text,
  template public.game_template,
  reveal_answers boolean,
  shuffle_questions boolean,
  shuffle_choices boolean,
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

-- start_play: optional list of question ids makes it a practice play of just those.
drop function public.start_play(uuid);
create function public.start_play(game_id uuid, only_ids text[] default null)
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
  if not found or not public.in_class(game.class_id) then
    raise exception 'Game not found.';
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

revoke execute on function public.start_play(uuid, text[]) from public, anon;
grant execute on function public.start_play(uuid, text[]) to authenticated;

-- submit_answer: same as before, plus practice plays only accept their own questions.
create or replace function public.submit_answer(session_id uuid, question_id text, chosen_index integer)
returns table (is_correct boolean, correct_index integer, recorded_index integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  play public.play_sessions;
  reveal boolean;
  question jsonb;
  answer_index integer;
  previous public.play_answers;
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

  select gi.reveal_answers into reveal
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
  correct_index := case when reveal then answer_index end;

  select * into previous
  from public.play_answers pa
  where pa.session_id = session_id and pa.question_id = question_id;
  if found then
    is_correct := previous.is_correct;
    recorded_index := previous.chosen_index;
    return next;
    return;
  end if;

  if chosen_index is null
    or chosen_index < 0
    or chosen_index >= jsonb_array_length(question -> 'choices')
  then
    raise exception 'That choice is not in this question.';
  end if;

  is_correct := chosen_index = answer_index;
  recorded_index := chosen_index;
  insert into public.play_answers (session_id, question_id, chosen_index, is_correct)
  values (session_id, question_id, chosen_index, is_correct);

  return next;
end;
$$;

-- Top 10 students for a game by best percent (earliest finish wins ties). Only
-- available when the teacher turned the leaderboard on, and only to the class's
-- teacher and students. Names are shortened to "First L." for privacy.
create function public.class_leaderboard(game_id uuid)
returns table (student_name text, score integer, total integer, is_me boolean)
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
    best.student_id = (select auth.uid())
  from public.game_instances gi
  join public.classes c on c.id = gi.class_id
  cross join lateral (
    select distinct on (ps.student_id) ps.student_id, ps.score, ps.total, ps.completed_at
    from public.play_sessions ps
    where ps.game_instance_id = gi.id
      and ps.completed_at is not null
      and ps.practice_ids is null
    order by ps.student_id, ps.score::numeric / ps.total desc, ps.completed_at
  ) best
  join public.profiles p on p.id = best.student_id
  where gi.id = game_id
    and c.leaderboard_enabled
    and (public.in_class(gi.class_id) or public.teaches_class(gi.class_id))
  order by best.score::numeric / best.total desc, best.completed_at
  limit 10;
$$;

revoke execute on function public.class_leaderboard(uuid) from public, anon;
grant execute on function public.class_leaderboard(uuid) to authenticated;
