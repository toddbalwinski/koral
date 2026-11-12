-- Class safety and fairness (context/upgrade-plan.md, chunk 1).
--   Join codes: the teacher can refresh the code (it never changes on its own) and close joining.
--   Server-side timing: start_question records when each question appeared; submit_answer treats an
--     answer far past the time limit as timed out and won't trust an impossibly fast reported time.
--   Absent students: the class reef averages over students active in the last 14 days.

-- Join codes ------------------------------------------------------------------------------------

alter table public.classes add column join_locked boolean not null default false;

-- A new code for the class; the old one stops working. Teacher of the class only.
create function public.refresh_join_code(target_class uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  fresh text;
begin
  if not public.teaches_class(target_class) then
    raise exception 'Only the class''s teacher can change its code.';
  end if;
  loop
    fresh := public.generate_join_code();
    begin
      update public.classes set join_code = fresh where id = target_class;
      return fresh;
    exception when unique_violation then
      -- Another class has it already; try another.
    end;
  end loop;
end;
$$;
revoke execute on function public.refresh_join_code(uuid) from public, anon;
grant execute on function public.refresh_join_code(uuid) to authenticated;

create or replace function public.join_class(code text)
returns public.classes
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.classes;
begin
  if not exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'student'
  ) then
    raise exception 'Only students can join a class.';
  end if;

  select * into target from public.classes where join_code = upper(trim(code));
  if not found then
    raise exception 'No class has that code.';
  end if;
  -- Closed to new students; someone already in the class rejoining is fine.
  if target.join_locked and not exists (
    select 1 from public.class_members m where m.class_id = target.id and m.student_id = (select auth.uid())
  ) then
    raise exception 'This class isn''t taking new students right now. Ask your teacher.';
  end if;

  insert into public.class_members (class_id, student_id)
  values (target.id, (select auth.uid()))
  on conflict do nothing;

  return target;
end;
$$;

-- Server-side timing ----------------------------------------------------------------------------

-- When each question of a play appeared on the student's screen. Written only by start_question.
create table public.play_question_starts (
  session_id uuid not null references public.play_sessions (id) on delete cascade,
  question_id text not null,
  round integer not null default 0,
  started_at timestamptz not null default clock_timestamp(),
  primary key (session_id, question_id, round)
);
alter table public.play_question_starts enable row level security;

create function public.start_question(session_id uuid, question_id text, round_number integer default 0)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
begin
  if not exists (
    select 1 from public.play_sessions ps
    where ps.id = session_id and ps.student_id = (select auth.uid()) and ps.completed_at is null
  ) then
    raise exception 'Play session not found.';
  end if;
  -- The first report wins, so a question's clock can't be restarted.
  insert into public.play_question_starts (session_id, question_id, round)
  values (session_id, question_id, coalesce(round_number, 0))
  on conflict do nothing;
end;
$$;
revoke execute on function public.start_question(uuid, text, integer) from public, anon;
grant execute on function public.start_question(uuid, text, integer) to authenticated;

-- submit_answer: as in 20261111000001_order_match.sql, plus the server-side timing check.
create or replace function public.submit_answer(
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
  explanation text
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
    return next;
    return;
  end if;

  if reef_runner and game.lives is not null and (
    select count(*) from public.play_answers pa where pa.session_id = session_id and not pa.is_correct
  ) >= game.lives then
    raise exception 'No lives left.';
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
    if game.time_limit_seconds is not null and server_ms > game.time_limit_seconds * 1000 + 5000 then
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
    session_id, question_id, round, chosen_index, answer_text, chosen_indexes, answer_list,
    is_correct, points
  )
  values (
    session_id, question_id, round_number, chosen_index, answer_text,
    chosen_indexes::smallint[], answer_list, is_correct, points
  );
  return next;
end;
$$;


-- Absent students -------------------------------------------------------------------------------

-- Students who count toward the class average: joined in the last 14 days, or finished a scored
-- play in the class in the last 14 days. With nobody active, everyone counts.
create function public.class_active_students(target_class uuid)
returns table (student_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with active as (
    select cm.student_id from public.class_members cm
    where cm.class_id = target_class and (
      cm.joined_at > now() - interval '14 days'
      or exists (
        select 1 from public.play_sessions ps
        join public.game_instances gi on gi.id = ps.game_instance_id
        where gi.class_id = target_class and ps.student_id = cm.student_id
          and ps.practice_ids is null and ps.completed_at > now() - interval '14 days'
      )
    )
  )
  select a.student_id from active a
  union all
  select cm.student_id from public.class_members cm
  where cm.class_id = target_class and not exists (select 1 from active);
$$;
revoke execute on function public.class_active_students(uuid) from public, anon, authenticated;

create or replace function public.class_reef_average(target_class uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(best.stars), 0)::numeric
    / greatest((select count(*) from public.class_active_students(target_class)), 1)
  from (
    select max(ps.stars) as stars
    from public.play_sessions ps
    join public.game_instances gi on gi.id = ps.game_instance_id
    join public.class_active_students(target_class) a on a.student_id = ps.student_id
    where gi.class_id = target_class and ps.practice_ids is null and ps.stars is not null
    group by ps.student_id, ps.game_instance_id
  ) as best;
$$;

-- class_reef also says how many students the average is over.
drop function public.class_reef(uuid);
create function public.class_reef(target_class uuid)
returns table (unlocked smallint, average numeric, active integer)
language sql
stable
security definer
set search_path = ''
as $$
  select c.reef_unlocked, round(public.class_reef_average(c.id), 2),
    (select count(*) from public.class_active_students(c.id))::integer
  from public.classes c
  where c.id = target_class and (public.in_class(c.id) or public.teaches_class(c.id));
$$;
revoke execute on function public.class_reef(uuid) from public, anon;
grant execute on function public.class_reef(uuid) to authenticated;
