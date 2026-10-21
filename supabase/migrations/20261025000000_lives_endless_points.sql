-- Lives, endless mode, and points (Reef Runner).
--
--   game_instances.lives    wrong answers a student can make before the game ends;
--                           null means off (a wrong answer never ends the game)
--   game_instances.endless  after the last question, start again from the top
--                           (round 1, 2, ...) until the lives run out
--   play_answers.round      which time through the questions; each question is
--                           graded once per round
--   play_answers.points     10 for a right answer, +5 for each answer already in
--                           the current streak (up to 30); 0 for a wrong one
--   play_sessions.points    the play's total points, set by finish_play()
--
-- Lives and endless only apply to Reef Runner games; Target Shoot ignores them.
-- score stays "correct answers" so class results keep their meaning.

-- game_instances -----------------------------------------------------------

alter table public.game_instances
  add column lives smallint check (lives between 1 and 5),
  add column endless boolean not null default false,
  -- An endless game with no lives could never end.
  add constraint game_instances_endless_needs_lives check (not endless or lives is not null);

-- play_answers -------------------------------------------------------------

alter table public.play_answers
  add column round smallint not null default 0 check (round between 0 and 999),
  add column points smallint not null default 0 check (points between 0 and 30),
  drop constraint play_answers_pkey,
  add primary key (session_id, question_id, round);

-- play_sessions ------------------------------------------------------------

-- Null for unfinished plays and for plays finished before this migration.
alter table public.play_sessions
  add column points integer check (points >= 0),
  add constraint play_sessions_points_finished_check check (points is null or completed_at is not null);

-- RPCs ---------------------------------------------------------------------

-- Same as before, plus the game's lives and endless settings.
drop function public.get_game_for_play(uuid);
create function public.get_game_for_play(game_id uuid)
returns table (
  title text,
  template public.game_template,
  reveal_answers boolean,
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

-- Grades one answer, as before, now per round and with points.
-- round_number defaults to 0, so callers from before this migration keep working.
-- A repeat call for the same question and round stores nothing and returns the
-- original result. In a Reef Runner game with lives, new answers are refused once
-- the play has as many wrong answers as the game has lives.
drop function public.submit_answer(uuid, text, integer);
create function public.submit_answer(
  session_id uuid,
  question_id text,
  chosen_index integer,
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

  if chosen_index is null
    or chosen_index < 0
    or chosen_index >= jsonb_array_length(question -> 'choices')
  then
    raise exception 'That choice is not in this question.';
  end if;

  is_correct := chosen_index = answer_index;
  recorded_index := chosen_index;
  if is_correct then
    -- Right answers since the last wrong one. The session lock keeps answers in order.
    select max(pa.answered_at) into last_wrong
    from public.play_answers pa
    where pa.session_id = session_id and not pa.is_correct;
    select count(*) into streak
    from public.play_answers pa
    where pa.session_id = session_id and pa.answered_at > coalesce(last_wrong, '-infinity');
    points := 10 + 5 * least(streak, 4);
  else
    points := 0;
  end if;

  insert into public.play_answers (session_id, question_id, round, chosen_index, is_correct, points)
  values (session_id, question_id, round_number, chosen_index, is_correct, points);
  return next;
end;
$$;

-- Finishes the calling student's play, as before, and totals its points.
-- score is the number of right answers. total stays the question count, except an
-- endless play that went past the first round, where it is the number answered.
-- Unanswered questions still count as wrong. Calling it again returns the same row.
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

revoke execute on function public.get_game_for_play(uuid) from public, anon;
revoke execute on function public.submit_answer(uuid, text, integer, integer) from public, anon;
grant execute on function public.get_game_for_play(uuid) to authenticated;
grant execute on function public.submit_answer(uuid, text, integer, integer) to authenticated;
