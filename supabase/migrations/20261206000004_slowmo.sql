-- Slow-mo (game-design §3.1): in a timed game (not Reef Runner, which has no timer), 3, 6, ... right
-- answers in a row give the next question half as much time again. The server applies it to its own
-- timing check and to the speed-bonus window, and returns whether the next question is slowed.

alter table public.play_sessions add column slowmo boolean not null default false;

-- The result gains slowmo, so the function is replaced.
drop function public.submit_answer(uuid, text, integer, integer, integer, text, integer[], text[]);

create function public.submit_answer(
  session_id uuid,
  question_id text,
  chosen_index integer default null,
  elapsed_ms integer default null,
  round_number integer default 0,
  answer_text text default null,
  chosen_indexes integer[] default null,
  answer_list text[] default null
)
returns table (
  is_correct boolean,
  correct_index integer,
  recorded_index integer,
  points integer,
  correct_indexes integer[],
  correct_text text,
  explanation text,
  big boolean,
  shield boolean,
  shielded boolean,
  slowmo boolean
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
  started timestamptz;
  server_ms integer;
  limit_s numeric;
  -- How the points split, stored with the answer for the teacher's attempt history.
  speed_pts integer := 0;
  streak_pts integer := 0;
  lives_on boolean;
  timed boolean;
  run integer;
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
  -- The time limit with the student's extra time (an accommodation), if any.
  limit_s := game.time_limit_seconds * coalesce((
    select cm.extra_time from public.class_members cm
    where cm.class_id = game.class_id and cm.student_id = (select auth.uid())
  ), 1);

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
      when 'order' then (
        select string_agg(t.item, ' → ' order by t.ord)
        from jsonb_array_elements_text(question -> 'items') with ordinality as t (item, ord)
      )
      when 'match' then (
        select string_agg((t.pair ->> 'left') || ' → ' || (t.pair ->> 'right'), '; ' order by t.ord)
        from jsonb_array_elements(question -> 'pairs') with ordinality as t (pair, ord)
      )
    end;
  end if;

  select * into previous
  from public.play_answers pa
  where pa.session_id = session_id and pa.question_id = question_id and pa.round = round_number;
  if found then
    is_correct := previous.is_correct;
    recorded_index := previous.chosen_index;
    points := previous.points;
    explanation := case when game.reveal_answers and not is_correct
      then question ->> 'explanation' end;
    big := previous.big;
    shield := play.shield;
    shielded := previous.shielded;
    slowmo := play.slowmo;
    return next;
    return;
  end if;

  lives_on := reef_runner and game.lives is not null;
  -- A shielded wrong answer costs no life.
  if lives_on and (
    select count(*) from public.play_answers pa
    where pa.session_id = session_id and not pa.is_correct and not pa.shielded
  ) >= game.lives then
    raise exception 'No lives left.';
  end if;

  -- Slow-mo: earned by the last answer, this question has half as much time again.
  timed := limit_s is not null and not reef_runner;
  if timed and play.slowmo then
    limit_s := limit_s * 1.5;
  end if;

  -- Server-side timing (new): when the question started, as the student's device reported it
  -- through start_question (the first report counts, so it can't be reset). Reef Runner paces its
  -- own gates, so its timing stays with the game.
  select qs.started_at into started
  from public.play_question_starts qs
  where qs.session_id = session_id and qs.question_id = question_id and qs.round = round_number;
  if started is not null and not reef_runner then
    server_ms := least(extract(epoch from clock_timestamp() - started) * 1000, 2000000000)::integer;
    -- An answer that arrives well after the time limit (say the tab was hidden to pause the timer)
    -- counts as timed out. 5 s of slack covers a slow network.
    if limit_s is not null and server_ms > limit_s * 1000 + 5000 then
      chosen_index := -1;
      answer_text := null;
      chosen_indexes := null;
      answer_list := null;
    end if;
    -- A reported time can't be much faster than the server saw (2 s of slack for the network).
    elapsed_ms := greatest(coalesce(elapsed_ms, 0), server_ms - 2000);
  end if;

  if chosen_index = -1 then
    -- "Time ran out": only in timed games, and with no other answer.
    if game.time_limit_seconds is null or answer_text is not null or chosen_indexes is not null
      or answer_list is not null
    then
      raise exception 'That choice is not in this question.';
    end if;
    is_correct := false;
  elsif qtype in ('choice', 'blank') then
    if chosen_index is null or chosen_index < 0 or chosen_index >= choice_count
      or answer_text is not null or chosen_indexes is not null or answer_list is not null
    then
      raise exception 'That choice is not in this question.';
    end if;
    is_correct := chosen_index = (question ->> 'answerIndex')::integer;
  elsif qtype = 'multi' then
    if chosen_index is not null or answer_text is not null or answer_list is not null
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
    if chosen_index is not null or chosen_indexes is not null or answer_list is not null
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
  elsif qtype in ('order', 'match') then
    if chosen_index is not null or answer_text is not null or chosen_indexes is not null
      or coalesce(cardinality(answer_list), 0) = 0 or cardinality(answer_list) > 6
    then
      raise exception 'That answer is not valid.';
    end if;
    -- The items in the right order, or each left's right-hand item, compared as a whole list.
    is_correct := coalesce(answer_list = (
      case qtype
        when 'order' then (
          select array_agg(t.item order by t.ord)
          from jsonb_array_elements_text(question -> 'items') with ordinality as t (item, ord)
        )
        else (
          select array_agg(t.pair ->> 'right' order by t.ord)
          from jsonb_array_elements(question -> 'pairs') with ordinality as t (pair, ord)
        )
      end
    ), false);
  else
    raise exception 'This question can''t be graded.';
  end if;

  recorded_index := chosen_index;
  -- Why the right answer is right: only after a wrong answer, and only when answers are shown
  -- (an explanation usually gives the answer away).
  explanation := case when game.reveal_answers and not is_correct
    then question ->> 'explanation' end;
  window_ms := round(coalesce(limit_s, 20) * 1000);
  points := case
    when not is_correct then 0
    when not game.speed_bonus then 1000
    else round(
      1000 * (1 - (least(greatest(coalesce(elapsed_ms, window_ms), 0), window_ms)::numeric
        / window_ms) / 2)
    )::integer
  end;
  -- With the speed bonus a right answer is a 500 base plus up to 500 for speed.
  if is_correct and game.speed_bonus then
    speed_pts := points - 500;
  end if;

  big := ((select count(*) from public.play_answers pa where pa.session_id = session_id) + 1) % 5 = 0;
  if big then
    points := points * 2;
    speed_pts := speed_pts * 2;
  end if;

  shielded := false;
  if reef_runner and is_correct then
    -- Right answers since the last wrong one. The session lock keeps answers in order.
    select max(pa.answered_at) into last_wrong
    from public.play_answers pa
    where pa.session_id = session_id and not pa.is_correct;
    select count(*) into streak
    from public.play_answers pa
    where pa.session_id = session_id and pa.answered_at > coalesce(last_wrong, '-infinity');
    streak_pts := 500 * least(streak, 4);
    points := points + streak_pts;
    -- 5, 10, ... in a row earns a shield (one at a time) when lives are on.
    if lives_on and (streak + 1) % 5 = 0 then
      update public.play_sessions ps set shield = true where ps.id = session_id;
      play.shield := true;
    end if;
  elsif lives_on and not is_correct and play.shield then
    update public.play_sessions ps set shield = false where ps.id = session_id;
    play.shield := false;
    shielded := true;
  end if;
  shield := play.shield;

  -- 3, 6, ... right in a row in a timed game earns slow-mo for the next question; using it (or
  -- not earning it) clears it.
  if timed then
    select count(*) into run
    from public.play_answers pa
    where pa.session_id = session_id and pa.answered_at > coalesce((
      select max(w.answered_at) from public.play_answers w
      where w.session_id = session_id and not w.is_correct
    ), '-infinity');
    slowmo := is_correct and (run + 1) % 3 = 0;
    update public.play_sessions ps set slowmo = slowmo where ps.id = session_id;
  else
    slowmo := false;
  end if;

  insert into public.play_answers (
    session_id, question_id, round, chosen_index, answer_text, chosen_indexes, answer_list,
    is_correct, points, elapsed_ms, speed_points, streak_points, big, shielded
  )
  values (
    session_id, question_id, round_number, chosen_index, answer_text,
    chosen_indexes::smallint[], answer_list, is_correct, points,
    greatest(elapsed_ms, 0), speed_pts, streak_pts, big, shielded
  );
  return next;
end;
$$;


revoke execute on function public.submit_answer(uuid, text, integer, integer, integer, text, integer[], text[])
  from public, anon;
grant execute on function public.submit_answer(uuid, text, integer, integer, integer, text, integer[], text[])
  to authenticated;
