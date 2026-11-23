-- Learning that earns (context/upgrade-plan.md, chunk 3).
--   Daily review: questions a student missed come back after 1, 3, 7 and 14 days (then they're
--     mastered). A review is a practice round of the due questions; finish_review moves each one
--     along and pays 5 coins per correct review, at most 25 a day.
--   Class reef goal: the teacher can set a goal (an average of stars by a date, and what it earns).
--   Cheers: a student can cheer a classmate's reef item once a day.

-- Daily review ---------------------------------------------------------------------------------

create table public.review_items (
  student_id uuid not null references public.profiles (id) on delete cascade,
  game_id uuid not null references public.game_instances (id) on delete cascade,
  question_id text not null,
  -- 0 = just missed; each correct review moves it on; 4 = mastered.
  step smallint not null default 0 check (step between 0 and 4),
  due_on date not null,
  primary key (student_id, game_id, question_id)
);
alter table public.review_items enable row level security;
create policy "Students read their own review" on public.review_items
  for select to authenticated using (student_id = (select auth.uid()));

-- Practice rounds already counted as reviews (so finishing one twice pays once).
create table public.review_sessions (
  session_id uuid primary key references public.play_sessions (id) on delete cascade
);
alter table public.review_sessions enable row level security;

-- Days until a question comes back after a right review that moves it to `new_step`: a miss comes
-- back after 1 day, then right reviews space it out to 3, 7 and 14 days; step 4 is mastered.
create function public.review_interval(new_step smallint)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (array[3, 7, 14, 14])[least(greatest(new_step, 1), 4)];
$$;

-- Up to 5 questions due today, from games still meant for the student. First adds any question the
-- student missed in a scored play and hasn't got in their review yet (due the day after the miss).
create function public.todays_review()
returns table (game_id uuid, game_title text, question_id text, step smallint)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := (select auth.uid());
begin
  insert into public.review_items (student_id, game_id, question_id, due_on)
  select me, gi.id, pa.question_id, (max(ps.completed_at) at time zone 'utc')::date + 1
  from public.play_answers pa
  join public.play_sessions ps on ps.id = pa.session_id
  join public.game_instances gi on gi.id = ps.game_instance_id
  where ps.student_id = me and ps.practice_ids is null and ps.completed_at is not null
    and not pa.is_correct
  group by gi.id, pa.question_id
  on conflict do nothing;

  return query
  select ri.game_id, gi.title, ri.question_id, ri.step
  from public.review_items ri
  join public.game_instances gi on gi.id = ri.game_id
  join public.game_content gc on gc.id = gi.content_id
  where ri.student_id = me and ri.step < 4 and ri.due_on <= current_date
    and public.game_is_mine(gi.id)
    -- Only questions still in the game (a teacher may have edited it).
    and exists (
      select 1 from jsonb_array_elements(gc.question_set -> 'questions') as q (elem)
      where q.elem ->> 'id' = ri.question_id
    )
  order by ri.due_on, gi.title, ri.question_id
  limit 5;
end;
$$;
revoke execute on function public.todays_review() from public, anon;
grant execute on function public.todays_review() to authenticated;

-- Counts a finished practice round as a review: each due question answered right moves on a step
-- (and pays 5 coins, at most 25 review coins a day); answered wrong, it comes back tomorrow.
-- Questions that weren't due are left alone. Returns the coins paid. Safe to call again.
create function public.finish_review(session_id uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  me uuid := (select auth.uid());
  play public.play_sessions;
  answer record;
  item public.review_items;
  paid_today integer;
  coins integer := 0;
begin
  select * into play from public.play_sessions ps where ps.id = session_id for update;
  if not found or play.student_id <> me or play.completed_at is null or play.practice_ids is null then
    raise exception 'That isn''t a finished practice round of yours.';
  end if;
  insert into public.review_sessions (session_id) values (play.id) on conflict do nothing;
  if not found then
    return 0;
  end if;

  select coalesce(sum(cl.amount), 0) into paid_today
  from public.coin_ledger cl
  where cl.student_id = me and cl.reason = 'review' and cl.created_at::date = current_date;

  for answer in
    select pa.question_id, pa.is_correct from public.play_answers pa
    where pa.session_id = play.id and pa.round = 0
  loop
    select * into item from public.review_items ri
    where ri.student_id = me and ri.game_id = play.game_instance_id and ri.question_id = answer.question_id
    for update;
    continue when not found or item.step >= 4 or item.due_on > current_date;
    if answer.is_correct then
      update public.review_items ri
      set step = item.step + 1, due_on = current_date + public.review_interval((item.step + 1)::smallint)
      where ri.student_id = me and ri.game_id = item.game_id and ri.question_id = item.question_id;
      if paid_today + coins + 5 <= 25 then
        coins := coins + 5;
      end if;
    else
      update public.review_items ri
      set step = 0, due_on = current_date + 1
      where ri.student_id = me and ri.game_id = item.game_id and ri.question_id = item.question_id;
    end if;
  end loop;

  if coins > 0 then
    insert into public.coin_ledger (student_id, game_id, session_id, amount, reason)
    values (me, play.game_instance_id, play.id, coins, 'review'::public.coin_reason);
  end if;
  return coins;
end;
$$;
revoke execute on function public.finish_review(uuid) from public, anon;
grant execute on function public.finish_review(uuid) to authenticated;

-- Class reef goal ------------------------------------------------------------------------------

alter table public.classes
  add column reef_goal_stars numeric(3, 1) check (reef_goal_stars between 0.5 and 15),
  add column reef_goal_reward text check (char_length(reef_goal_reward) <= 80),
  add column reef_goal_by date;

-- Cheers ---------------------------------------------------------------------------------------

create table public.reef_cheers (
  reef_item_id uuid not null references public.reef_items (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  cheered_on date not null default current_date,
  primary key (reef_item_id, student_id, cheered_on)
);
alter table public.reef_cheers enable row level security;

-- A classmate cheers a reef item (not their own), once a day. Returns its total cheers.
create function public.cheer_reef_item(reef_item uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  item public.reef_items;
begin
  select * into item from public.reef_items ri where ri.id = reef_item;
  if not found or not public.in_class(item.class_id) then
    raise exception 'That isn''t on your class''s reef.';
  end if;
  if item.owner_id = (select auth.uid()) then
    raise exception 'You can''t cheer your own. Cheer a classmate''s!';
  end if;
  insert into public.reef_cheers (reef_item_id, student_id) values (item.id, (select auth.uid()))
  on conflict do nothing;
  return (select count(*) from public.reef_cheers rc where rc.reef_item_id = item.id);
end;
$$;
revoke execute on function public.cheer_reef_item(uuid) from public, anon;
grant execute on function public.cheer_reef_item(uuid) to authenticated;

-- class_reef_items: as in 20261111000009_reef_world.sql, plus cheers (total) and whether the caller
-- cheered it today.
drop function public.class_reef_items(uuid);
create function public.class_reef_items(target_class uuid)
returns table (
  id uuid,
  item_id text,
  x smallint,
  y smallint,
  level smallint,
  added_by text,
  mine boolean,
  spent integer,
  plot_id text,
  changed_at timestamptz,
  cheers integer,
  cheered_today boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select ri.id, ri.item_id, ri.x, ri.y, ri.level, p.display_name,
    ri.owner_id is not distinct from (select auth.uid()),
    coalesce((select -sum(cl.amount) from public.coin_ledger cl where cl.reef_item_id = ri.id), 0)::integer,
    ri.plot_id, ri.changed_at,
    (select count(*) from public.reef_cheers rc where rc.reef_item_id = ri.id)::integer,
    exists (
      select 1 from public.reef_cheers rc
      where rc.reef_item_id = ri.id and rc.student_id = (select auth.uid()) and rc.cheered_on = current_date
    )
  from public.reef_items ri
  left join public.profiles p on p.id = ri.owner_id
  where ri.class_id = target_class
    and (public.in_class(target_class) or public.teaches_class(target_class))
  order by ri.created_at;
$$;
revoke execute on function public.class_reef_items(uuid) from public, anon;
grant execute on function public.class_reef_items(uuid) to authenticated;
