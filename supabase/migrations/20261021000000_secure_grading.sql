-- Server-side grading and per-question results.
--
-- Before this migration students could read game_content.question_set, which
-- includes every answerIndex, and they wrote their own score into play_sessions.
-- Now a play goes through RPCs and the browser never sees the answer key:
--
--   get_game_for_play(game)   the game's questions with answerIndex removed
--   start_play(game)          creates an unfinished play_sessions row
--   submit_answer(session, …) grades one answer and stores it in play_answers
--   finish_play(session)      sets completed_at and score from play_answers
--
-- game_instances.reveal_answers lets the teacher choose whether a wrong answer
-- shows the right one.

-- game_content: students no longer read it directly -----------------------

drop policy "Students read content of their games" on public.game_content;

-- game_instances -----------------------------------------------------------

alter table public.game_instances
  add column reveal_answers boolean not null default true;

-- play_sessions ------------------------------------------------------------
-- A row now exists from the start of a play. score and completed_at stay null
-- until finish_play(). total is the question count, fixed when the play starts.
-- content_id is the exact content version the play was graded against (null for
-- plays recorded before this migration).

alter table public.play_sessions
  add column content_id uuid references public.game_content (id),
  alter column score drop not null,
  alter column started_at set default now(),
  alter column completed_at drop not null,
  alter column completed_at drop default,
  add constraint play_sessions_finished_check check ((score is null) = (completed_at is null));

create index play_sessions_content_id_idx on public.play_sessions (content_id);

drop policy "Students record own plays" on public.play_sessions;
revoke insert, update, delete on public.play_sessions from anon, authenticated;

-- play_answers -------------------------------------------------------------
-- One row per answered question in a play. Written only by submit_answer().

create table public.play_answers (
  session_id uuid not null references public.play_sessions (id) on delete cascade,
  question_id text not null check (char_length(question_id) between 1 and 100),
  chosen_index smallint not null check (chosen_index between 0 and 3),
  is_correct boolean not null,
  answered_at timestamptz not null default now(),
  primary key (session_id, question_id)
);

alter table public.play_answers enable row level security;

create policy "Students read own answers" on public.play_answers
  for select to authenticated using (
    exists (
      select 1 from public.play_sessions ps
      where ps.id = session_id and ps.student_id = (select auth.uid())
    )
  );

create policy "Teachers read their class answers" on public.play_answers
  for select to authenticated using (
    exists (
      select 1
      from public.play_sessions ps
      join public.game_instances gi on gi.id = ps.game_instance_id
      where ps.id = session_id and public.teaches_class(gi.class_id)
    )
  );

revoke insert, update, delete on public.play_answers from anon, authenticated;

-- RPCs ---------------------------------------------------------------------

-- The game a student is about to play, without answers. Returns no row unless
-- the caller is in the game's class.
create function public.get_game_for_play(game_id uuid)
returns table (
  title text,
  template public.game_template,
  reveal_answers boolean,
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

-- Starts a play of this game for the calling student. Returns the session id.
create function public.start_play(game_id uuid)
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

  select jsonb_array_length(gc.question_set -> 'questions') into question_count
  from public.game_content gc
  where gc.id = game.content_id;

  insert into public.play_sessions (game_instance_id, student_id, content_id, total)
  values (game.id, (select auth.uid()), game.content_id, question_count)
  returning id into new_session;

  return new_session;
end;
$$;

-- Grades one answer against the content version the play started with.
-- Each question is graded once per play: a repeat call (for example a retry after
-- a dropped connection) stores nothing and returns the original result, including
-- the originally chosen index. correct_index is only returned when the teacher
-- turned on reveal_answers.
create function public.submit_answer(session_id uuid, question_id text, chosen_index integer)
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
  -- Lock the session so answers and finish_play() for one play run one at a time.
  select * into play from public.play_sessions ps where ps.id = session_id for update;
  if not found or play.student_id <> (select auth.uid()) then
    raise exception 'Play session not found.';
  end if;
  if play.completed_at is not null then
    raise exception 'This game is already finished.';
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

-- Finishes the calling student's play and scores it from play_answers.
-- Unanswered questions count as wrong. Calling it again returns the same row.
create function public.finish_play(session_id uuid)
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
    completed_at = greatest(now(), ps.started_at)
  where ps.id = play.id
  returning * into play;

  return play;
end;
$$;

revoke execute on function public.get_game_for_play(uuid) from public, anon;
revoke execute on function public.start_play(uuid) from public, anon;
revoke execute on function public.submit_answer(uuid, text, integer) from public, anon;
revoke execute on function public.finish_play(uuid) from public, anon;
grant execute on function public.get_game_for_play(uuid) to authenticated;
grant execute on function public.start_play(uuid) to authenticated;
grant execute on function public.submit_answer(uuid, text, integer) to authenticated;
grant execute on function public.finish_play(uuid) to authenticated;
