-- More question types (context/platform-plan.md §2b). A question may now carry a "type":
--
--   (none)   multiple choice or true/false: choices + answerIndex (unchanged)
--   blank    fill in the blank from a word bank: the same shape; the prompt has a ___ gap
--   text     fill in the blank by typing: answers (1-5 accepted, compared without case or
--            extra spaces)
--   number   a typed number: answer ("12", "0.5", "3/4"), compared by exact value
--   multi    pick all that apply: choices + answerIndexes; right only on an exact match
--
-- Mirrored by src/lib/grading.ts (gradeAnswer, answerKey, parseNumber). Validation of the
-- question_set JSON stays in the app (parseQuestionSet).
--
-- get_game_for_play now copies an allow-list of keys (id, type, prompt, choices) instead of
-- removing answerIndex, so no answer key of any type can reach a student.

-- Answers ------------------------------------------------------------------

alter table public.play_answers
  alter column chosen_index drop not null,
  add column answer_text text check (char_length(answer_text) <= 60),
  add column chosen_indexes smallint[] check (chosen_indexes <@ '{0,1,2,3}'::smallint[]),
  add constraint play_answers_one_answer
    check (num_nonnulls(chosen_index, answer_text, chosen_indexes) = 1);

-- Typed words compare without case or extra spaces (answerKey in grading.ts).
create function public.answer_key(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(btrim(regexp_replace(t, '\s+', ' ', 'g')));
$$;

-- A typed number as {numerator, denominator}, or null (parseNumber in grading.ts). Spaces and
-- thousands commas are ignored; a fraction needs digits on both sides and a non-zero bottom.
create function public.answer_number(t text)
returns numeric[]
language sql
immutable
set search_path = ''
as $$
  select case
    when s ~ '^-?\d+/\d+$' then
      case when split_part(s, '/', 2)::numeric = 0 then null
        else array[split_part(s, '/', 1)::numeric, split_part(s, '/', 2)::numeric] end
    when s ~ '^-?(\d+\.?\d*|\.\d+)$' then array[s::numeric, 1::numeric]
  end
  from (select regexp_replace(coalesce(t, ''), '[\s,]', '', 'g') as s) as typed;
$$;

revoke execute on function public.answer_key(text) from public, anon;
revoke execute on function public.answer_number(text) from public, anon;

-- RPCs ---------------------------------------------------------------------

-- get_game_for_play: each question is rebuilt from id, type, prompt and choices only.
-- Typed questions get an empty choices list.
create or replace function public.get_game_for_play(game_id uuid)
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
        select coalesce(
          jsonb_agg(
            jsonb_strip_nulls(jsonb_build_object(
              'id', q.elem -> 'id',
              'type', q.elem -> 'type',
              'prompt', q.elem -> 'prompt',
              'choices', coalesce(q.elem -> 'choices', '[]'::jsonb)
            ))
            order by q.ord
          ),
          '[]'::jsonb
        )
        from jsonb_array_elements(gc.question_set -> 'questions') with ordinality as q (elem, ord)
      )
    )
  from public.game_instances gi
  join public.game_content gc on gc.id = gi.content_id
  where gi.id = game_id and public.in_class(gi.class_id);
$$;

-- submit_answer: grades by question type. A choice question takes chosen_index (as before);
-- a typed question takes answer_text; pick-all takes chosen_indexes. chosen_index = -1 is
-- still "time ran out" in a timed game, for every type. Sending the wrong kind of answer for
-- the question is an error. Also returns the right choices (pick-all) or an accepted answer
-- (typed) when the teacher shows answers.
drop function public.submit_answer(uuid, text, integer, integer, integer);
create function public.submit_answer(
  session_id uuid,
  question_id text,
  chosen_index integer default null,
  elapsed_ms integer default null,
  round_number integer default 0,
  answer_text text default null,
  chosen_indexes integer[] default null
)
returns table (
  is_correct boolean,
  correct_index integer,
  recorded_index integer,
  points integer,
  correct_indexes integer[],
  correct_text text
)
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
  qtype text;
  choice_count integer;
  previous public.play_answers;
  window_ms integer;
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

  qtype := coalesce(question ->> 'type', 'choice');
  choice_count := coalesce(jsonb_array_length(question -> 'choices'), 0);
  if game.reveal_answers then
    correct_index := case when qtype in ('choice', 'blank')
      then (question ->> 'answerIndex')::integer end;
    correct_indexes := case when qtype = 'multi' then (
      select array_agg(v::integer order by v::integer)
      from jsonb_array_elements_text(question -> 'answerIndexes') as v
    ) end;
    correct_text := case qtype
      when 'text' then question -> 'answers' ->> 0
      when 'number' then question ->> 'answer'
    end;
  end if;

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

  if chosen_index = -1 then
    -- "Time ran out": only in timed games, and with no other answer.
    if game.time_limit_seconds is null or answer_text is not null or chosen_indexes is not null then
      raise exception 'That choice is not in this question.';
    end if;
    is_correct := false;
  elsif qtype in ('choice', 'blank') then
    if chosen_index is null or chosen_index < 0 or chosen_index >= choice_count
      or answer_text is not null or chosen_indexes is not null
    then
      raise exception 'That choice is not in this question.';
    end if;
    is_correct := chosen_index = (question ->> 'answerIndex')::integer;
  elsif qtype = 'multi' then
    if chosen_index is not null or answer_text is not null
      or coalesce(cardinality(chosen_indexes), 0) = 0
      or exists (
        select 1 from unnest(chosen_indexes) as i where i is null or i < 0 or i >= choice_count
      )
    then
      raise exception 'That choice is not in this question.';
    end if;
    is_correct := (
      select array_agg(distinct i order by i) from unnest(chosen_indexes) as i
    ) = (
      select array_agg(distinct v::integer order by v::integer)
      from jsonb_array_elements_text(question -> 'answerIndexes') as v
    );
  elsif qtype in ('text', 'number') then
    if chosen_index is not null or chosen_indexes is not null
      or answer_text is null or char_length(answer_text) > 60
    then
      raise exception 'That answer is not valid.';
    end if;
    if qtype = 'text' then
      is_correct := exists (
        select 1 from jsonb_array_elements_text(question -> 'answers') as a
        where public.answer_key(a) = public.answer_key(answer_text)
      );
    else
      is_correct := coalesce((
        select typed[1] * key[2] = key[1] * typed[2]
        from (
          select public.answer_number(answer_text) as typed,
            public.answer_number(question ->> 'answer') as key
        ) as n
      ), false);
    end if;
  else
    raise exception 'This question can''t be graded.';
  end if;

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

  insert into public.play_answers (
    session_id, question_id, round, chosen_index, answer_text, chosen_indexes, is_correct, points
  )
  values (
    session_id, question_id, round_number, chosen_index, answer_text,
    chosen_indexes::smallint[], is_correct, points
  );
  return next;
end;
$$;

revoke execute on function public.submit_answer(uuid, text, integer, integer, integer, text, integer[])
  from public, anon;
grant execute on function public.submit_answer(uuid, text, integer, integer, integer, text, integer[])
  to authenticated;
