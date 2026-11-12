-- The teaching loop (context/upgrade-plan.md, chunk 2).
--   Games for some students: game_instances.student_ids (null = the whole class). Students only see and play
--     games meant for them; the teacher's review of missed questions uses this.
--   Accommodations per student per class: extra time (x1.5 or x2), read-aloud always on, and fewer choices
--     (one wrong choice taken away on the server). get_game_for_play applies them; submit_answer uses the
--     longer time limit.

alter table public.game_instances add column student_ids uuid[];

alter table public.class_members
  add column extra_time numeric(2, 1) not null default 1 check (extra_time in (1, 1.5, 2)),
  add column read_aloud boolean not null default false,
  add column fewer_choices boolean not null default false;

-- Whether the caller may play this game: in its class, and it's for everyone or names them.
create function public.game_is_mine(target_game uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.game_instances gi
    where gi.id = target_game and public.in_class(gi.class_id)
      and (gi.student_ids is null or (select auth.uid()) = any (gi.student_ids))
  );
$$;
revoke execute on function public.game_is_mine(uuid) from public, anon;
grant execute on function public.game_is_mine(uuid) to authenticated;

drop policy "Students read their class games" on public.game_instances;
create policy "Students read their class games" on public.game_instances
  for select to authenticated using (
    public.in_class(class_id) and (student_ids is null or (select auth.uid()) = any (student_ids))
  );

-- Teacher only: a student's accommodations in one class.
create function public.set_student_supports(
  target_class uuid, target_student uuid, extra numeric, aloud boolean, fewer boolean
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.teaches_class(target_class) then
    raise exception 'Only the class''s teacher can change a student''s supports.';
  end if;
  update public.class_members
  set extra_time = extra, read_aloud = aloud, fewer_choices = fewer
  where class_id = target_class and student_id = target_student;
  if not found then
    raise exception 'That student isn''t in this class.';
  end if;
end;
$$;
revoke execute on function public.set_student_supports(uuid, uuid, numeric, boolean, boolean) from public, anon;
grant execute on function public.set_student_supports(uuid, uuid, numeric, boolean, boolean) to authenticated;

-- start_play: as in 20261025000000_game_settings_practice_leaderboard.sql, but only games meant for the caller.
create or replace function public.start_play(game_id uuid, only_ids text[] default null)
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
  if not found or not public.game_is_mine(game.id) then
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

-- get_game_for_play: as in 20261111000005_question_images.sql, plus: only games meant for the caller;
-- the time limit with their extra time; read_aloud; and, with fewer choices, one wrong choice removed
-- from multiple-choice questions of 3+ choices (choiceIds lists the original index of each choice left,
-- since answers are graded by original index).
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
  question_set jsonb,
  read_aloud boolean
)
language sql
-- volatile: put-in-order and matching items are shuffled on every load
volatile
security definer
set search_path = ''
as $$
  with me as (
    select coalesce(cm.extra_time, 1) as extra, coalesce(cm.read_aloud, false) as aloud,
      coalesce(cm.fewer_choices, false) as fewer
    from public.game_instances gi
    left join public.class_members cm on cm.class_id = gi.class_id and cm.student_id = (select auth.uid())
    where gi.id = game_id
  )
  select
    gi.title,
    gi.template,
    gi.reveal_answers,
    gi.shuffle_questions,
    gi.shuffle_choices,
    gi.speed_bonus,
    round(gi.time_limit_seconds * me.extra)::integer,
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
              'image', q.elem -> 'image',
              'imageAlt', q.elem -> 'imageAlt',
              'lefts', case when q.elem ->> 'type' = 'match' then (
                select jsonb_agg(p.pair -> 'left' order by p.ord)
                from jsonb_array_elements(q.elem -> 'pairs') with ordinality as p (pair, ord)
              ) end,
              'choices', case
                when q.elem ->> 'type' = 'order' then (
                  select jsonb_agg(i.item order by random())
                  from jsonb_array_elements(q.elem -> 'items') as i (item)
                )
                when q.elem ->> 'type' = 'match' then (
                  select jsonb_agg(p.pair -> 'right' order by random())
                  from jsonb_array_elements(q.elem -> 'pairs') as p (pair)
                )
                when q.removed is not null then (
                  select jsonb_agg(c.choice order by c.ord)
                  from jsonb_array_elements(q.elem -> 'choices') with ordinality as c (choice, ord)
                  where c.ord - 1 <> q.removed
                )
                else coalesce(q.elem -> 'choices', '[]'::jsonb)
              end,
              'choiceIds', case when q.removed is not null then (
                select jsonb_agg(c.ord - 1 order by c.ord)
                from jsonb_array_elements(q.elem -> 'choices') with ordinality as c (choice, ord)
                where c.ord - 1 <> q.removed
              ) end
            ))
            order by q.ord
          ),
          '[]'::jsonb
        )
        from (
          select qq.elem, qq.ord,
            -- With fewer choices: the last wrong choice of a 3+ choice multiple-choice question.
            case when me.fewer and coalesce(qq.elem ->> 'type', 'choice') in ('choice', 'blank')
              and jsonb_array_length(qq.elem -> 'choices') >= 3
            then (
              select max(c.ord - 1)
              from jsonb_array_elements(qq.elem -> 'choices') with ordinality as c (choice, ord)
              where c.ord - 1 <> (qq.elem ->> 'answerIndex')::integer
            ) end as removed
          from jsonb_array_elements(gc.question_set -> 'questions') with ordinality as qq (elem, ord)
        ) as q
      )
    ),
    me.aloud
  from public.game_instances gi
  join public.game_content gc on gc.id = gi.content_id
  cross join me
  where gi.id = game_id and public.game_is_mine(gi.id);
$$;
revoke execute on function public.get_game_for_play(uuid) from public, anon;
grant execute on function public.get_game_for_play(uuid) to authenticated;

-- submit_answer: as in 20261112000000_class_safety.sql, but the time limit includes extra time.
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
  limit_s numeric;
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
