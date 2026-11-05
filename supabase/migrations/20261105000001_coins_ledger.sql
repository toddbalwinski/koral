-- Stars and the coins ledger (context/game-design.md §5 and §6).
--
--   play_sessions.stars    0-3, set by finish_play for non-practice plays (null for practice).
--                          Normal games: 1 star from 50% right, 2 from 80%, 3 at 100% (of the
--                          question count). Endless Reef Runner: 3 stars at endless_star_rounds x
--                          questions right answers, 2 at half of that, 1 at a quarter (rounded up).
--                          Mirrored by src/lib/stars.ts.
--   coin_ledger            Every coin a student earns, one row each. Per student and game:
--                          10 coins the first time each question is answered right (first_correct)
--                          and 5 coins the first time each star level is reached (star_milestone).
--                          Unique indexes make both pay once, even if finish_play runs twice or
--                          two plays finish at once. Practice plays pay nothing. Nobody writes the
--                          ledger directly; deleting a game keeps its coins (links are cleared).
--                          Mirrored by src/lib/coins.ts.
--   finish_play(session)   Same signature and result as before; also sets stars and pays coins,
--                          and stamps completed_at with clock_timestamp() instead of now().
--   play_rewards(session)  The play's stars, the coins it earned, and the student's best stars
--                          on that game before it. Own plays only.
--   my_coin_balance()      The caller's total coins.
--
-- Builds on finish_play from 20261029000001_reef_runner_lives_endless_streak.sql and the
-- endless_star_rounds column from 20261105000000_game_goals.sql.

create type public.coin_reason as enum ('first_correct', 'star_milestone');

alter table public.play_sessions
  add column stars smallint constraint play_sessions_stars_check check (stars between 0 and 3);

create table public.coin_ledger (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  game_id uuid references public.game_instances (id) on delete set null,
  session_id uuid references public.play_sessions (id) on delete set null,
  amount integer not null check (amount <> 0),
  reason public.coin_reason not null,
  question_id text,
  star_level smallint check (star_level between 1 and 3),
  created_at timestamptz not null default now(),
  constraint coin_ledger_question_only_for_first_correct
    check ((reason::text = 'first_correct') = (question_id is not null)),
  constraint coin_ledger_level_only_for_star_milestone
    check ((reason::text = 'star_milestone') = (star_level is not null))
);

create unique index coin_ledger_first_correct_once
  on public.coin_ledger (student_id, game_id, question_id) where reason = 'first_correct';
create unique index coin_ledger_star_milestone_once
  on public.coin_ledger (student_id, game_id, star_level) where reason = 'star_milestone';
create index coin_ledger_student on public.coin_ledger (student_id);
create index coin_ledger_session on public.coin_ledger (session_id);

alter table public.coin_ledger enable row level security;

create policy "Students read own coins" on public.coin_ledger
  for select to authenticated using (student_id = (select auth.uid()));
create policy "Teachers read their students' coins" on public.coin_ledger
  for select to authenticated using (public.is_my_student(student_id));

revoke insert, update, delete on public.coin_ledger from anon, authenticated;

-- finish_play: as before, then (non-practice plays only) stars and coins.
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
  game public.game_instances;
  questions integer;
  target integer;
  earned smallint;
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
    -- The actual moment (not the transaction start), so plays finished in one transaction
    -- still have an order for play_rewards' previous best.
    completed_at = greatest(clock_timestamp(), ps.started_at)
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

  if play.practice_ids is not null then
    return play;
  end if;

  select * into game from public.game_instances gi where gi.id = play.game_instance_id;
  select jsonb_array_length(gc.question_set -> 'questions') into questions
  from public.game_content gc
  where gc.id = play.content_id;

  -- Integer comparisons, so exact thresholds count (same as src/lib/stars.ts).
  if game.template::text = 'reef-runner' and game.endless then
    target := game.endless_star_rounds * questions;
    earned := case
      when target <= 0 then 0
      when play.score >= target then 3
      when play.score * 2 >= target then 2
      when play.score * 4 >= target then 1
      else 0
    end;
  else
    earned := case
      when questions <= 0 then 0
      when play.score >= questions then 3
      when play.score * 100 >= 80 * questions then 2
      when play.score * 100 >= 50 * questions then 1
      else 0
    end;
  end if;

  update public.play_sessions ps set stars = earned where ps.id = play.id returning ps.* into play;

  insert into public.coin_ledger (student_id, game_id, session_id, amount, reason, question_id)
  select distinct play.student_id, play.game_instance_id, play.id, 10, 'first_correct'::public.coin_reason,
    pa.question_id
  from public.play_answers pa
  where pa.session_id = play.id and pa.is_correct
  on conflict (student_id, game_id, question_id) where reason = 'first_correct' do nothing;

  insert into public.coin_ledger (student_id, game_id, session_id, amount, reason, star_level)
  select play.student_id, play.game_instance_id, play.id, 5, 'star_milestone'::public.coin_reason,
    level::smallint
  from generate_series(1, earned) as level
  on conflict (student_id, game_id, star_level) where reason = 'star_milestone' do nothing;

  return play;
end;
$$;

create function public.play_rewards(session_id uuid)
returns table (stars smallint, coins_awarded integer, previous_best_stars smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ps.stars,
    coalesce((
      select sum(cl.amount) from public.coin_ledger cl where cl.session_id = ps.id
    ), 0)::integer,
    coalesce((
      select max(other.stars)
      from public.play_sessions other
      where other.game_instance_id = ps.game_instance_id
        and other.student_id = ps.student_id
        and other.id <> ps.id
        and other.practice_ids is null
        and other.completed_at < ps.completed_at
    ), 0)::smallint
  from public.play_sessions ps
  where ps.id = play_rewards.session_id
    and ps.student_id = (select auth.uid())
    and ps.completed_at is not null;
$$;

create function public.my_coin_balance()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(cl.amount), 0)::integer
  from public.coin_ledger cl
  where cl.student_id = (select auth.uid());
$$;

revoke execute on function public.play_rewards(uuid) from public, anon;
revoke execute on function public.my_coin_balance() from public, anon;
grant execute on function public.play_rewards(uuid) to authenticated;
grant execute on function public.my_coin_balance() to authenticated;
