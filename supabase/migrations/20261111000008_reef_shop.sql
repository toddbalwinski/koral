-- The reef shop (context/game-design.md §11): the class reef is built by its students.
--
--   reef_catalog       What can go on a reef: creatures and plants, decorations, and water
--                      (backgrounds), each with a price and `unlock`, the number of reef unlocks the
--                      class needs (classes.reef_unlocked, raised by class stars in finish_play).
--                      So stars unlock items and coins buy them. Mirrored by src/lib/reef.ts.
--   reef_items         What a class's reef holds: an item at (x, y) on the 400 x 200 picture, its
--                      level (1-3), and who added it. Water rows have no position; the newest one
--                      is the class's water.
--   buy_reef_item(class, item, x, y)
--                      A student in the class spends their own coins; anyone in the class sees it.
--                      At most 6 placed things per student per class and 40 per class.
--   upgrade_reef_item(item)
--                      Any student in the class raises an item's level: level 2 costs its price,
--                      level 3 twice its price.
--   move_reef_item(item, x, y)
--                      The student who added it moves it.
--   remove_reef_item(item)
--                      The class's teacher removes it; everyone who paid for it gets their coins back.
--   class_reef_items(class)
--                      The reef's contents with each adder's name, for the class and its teacher.
--
-- Purchases need rewards (classes.rewards_enabled) and the reef (classes.reef_enabled) on.

create table public.reef_catalog (
  id text primary key,
  kind text not null check (kind in ('creature', 'decor', 'water')),
  name text not null,
  price integer not null check (price > 0),
  unlock smallint not null check (unlock between 0 and 12)
);

insert into public.reef_catalog (id, kind, name, price, unlock) values
  ('seagrass', 'creature', 'Seagrass', 15, 1),
  ('brain-coral', 'creature', 'Brain coral', 20, 2),
  ('clownfish', 'creature', 'Clownfish', 25, 3),
  ('starfish', 'creature', 'Starfish', 25, 4),
  ('staghorn-coral', 'creature', 'Staghorn coral', 30, 5),
  ('blue-tang', 'creature', 'Blue tang', 35, 6),
  ('kelp', 'creature', 'Kelp', 35, 7),
  ('sea-fan', 'creature', 'Sea fan', 40, 8),
  ('seahorse', 'creature', 'Seahorse', 45, 9),
  ('minnows', 'creature', 'School of minnows', 50, 10),
  ('octopus', 'creature', 'Octopus', 60, 11),
  ('sea-turtle', 'creature', 'Sea turtle', 70, 12),
  ('treasure-chest', 'decor', 'Treasure chest', 30, 0),
  ('sandcastle', 'decor', 'Sandcastle', 45, 3),
  ('shipwreck', 'decor', 'Shipwreck', 80, 6),
  ('sunlit', 'water', 'Sunlit shallows', 60, 2),
  ('twilight', 'water', 'Twilight', 80, 5),
  ('glow-night', 'water', 'Glowing night', 100, 9);

create table public.reef_items (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  item_id text not null references public.reef_catalog (id),
  x smallint check (x between 0 and 400),
  y smallint check (y between 0 and 200),
  level smallint not null default 1 check (level between 1 and 3),
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  constraint reef_items_position check ((x is null) = (y is null))
);
create index reef_items_class on public.reef_items (class_id);

-- Reef coins: purchases are negative rows, refunds positive; both name the catalogue item, and
-- reef_item_id points at the placed item while it exists.
alter table public.coin_ledger
  add column reef_catalog_id text references public.reef_catalog (id),
  add column reef_item_id uuid references public.reef_items (id) on delete set null,
  add constraint coin_ledger_reef_item_only_for_reef
    check ((reason::text in ('reef_purchase', 'reef_refund')) = (reef_catalog_id is not null));

alter table public.reef_catalog enable row level security;
alter table public.reef_items enable row level security;
create policy "Anyone signed in reads the reef catalogue" on public.reef_catalog
  for select to authenticated using (true);
-- reef_items has no policies: it is read through class_reef_items() and written by the functions.
revoke insert, update, delete on public.reef_catalog from anon, authenticated;
revoke all on public.reef_items from anon, authenticated;

-- Internal: checks a student may spend on this class's reef, locks them (one purchase at a time,
-- as in buy_cosmetic) and returns their balance.
create function public.reef_spender(target_class uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  balance integer;
begin
  perform 1 from public.profiles p where p.id = me and p.role = 'student' for update;
  if not found or not public.in_class(target_class) then
    raise exception 'Only students in this class can add to its reef.';
  end if;
  if not exists (
    select 1 from public.classes c
    where c.id = target_class and c.rewards_enabled and c.reef_enabled
  ) then
    raise exception 'The reef shop is turned off for this class.';
  end if;
  select coalesce(sum(cl.amount), 0) into balance from public.coin_ledger cl where cl.student_id = me;
  return balance;
end;
$$;
revoke execute on function public.reef_spender(uuid) from public, anon, authenticated;

create function public.buy_reef_item(target_class uuid, item_id text, at_x integer, at_y integer)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  me uuid := (select auth.uid());
  item public.reef_catalog;
  balance integer;
  unlocked smallint;
  placed public.reef_items;
begin
  balance := public.reef_spender(target_class);
  select * into item from public.reef_catalog rc where rc.id = item_id;
  if not found then
    raise exception 'No such item.';
  end if;
  -- Lock the class so the per-class limit holds when two students buy at once.
  select c.reef_unlocked into unlocked from public.classes c where c.id = target_class for update;
  if item.unlock > unlocked then
    raise exception 'The class hasn''t unlocked that yet.';
  end if;
  if item.kind = 'water' then
    at_x := null;
    at_y := null;
  else
    if at_x is null or at_y is null or at_x not between 0 and 400 or at_y not between 0 and 200 then
      raise exception 'Choose a spot on the reef.';
    end if;
    if (
      select count(*) from public.reef_items ri join public.reef_catalog rc on rc.id = ri.item_id
      where ri.class_id = target_class and rc.kind <> 'water' and ri.owner_id = me
    ) >= 6 then
      raise exception 'You''ve added 6 things to this reef already. Upgrade one instead!';
    end if;
    if (
      select count(*) from public.reef_items ri join public.reef_catalog rc on rc.id = ri.item_id
      where ri.class_id = target_class and rc.kind <> 'water'
    ) >= 40 then
      raise exception 'This reef is full. Upgrade something instead!';
    end if;
  end if;
  if balance < item.price then
    raise exception 'Not enough coins.';
  end if;
  insert into public.reef_items (class_id, item_id, x, y, owner_id)
  values (target_class, item.id, at_x, at_y, me)
  returning * into placed;
  insert into public.coin_ledger (student_id, amount, reason, reef_catalog_id, reef_item_id)
  values (me, -item.price, 'reef_purchase'::public.coin_reason, item.id, placed.id);
  return balance - item.price;
end;
$$;

create function public.upgrade_reef_item(reef_item uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  me uuid := (select auth.uid());
  placed public.reef_items;
  item public.reef_catalog;
  balance integer;
  cost integer;
begin
  select * into placed from public.reef_items ri where ri.id = reef_item;
  if not found then
    raise exception 'That isn''t on the reef any more.';
  end if;
  balance := public.reef_spender(placed.class_id);
  select * into placed from public.reef_items ri where ri.id = reef_item for update;
  select * into item from public.reef_catalog rc where rc.id = placed.item_id;
  if item.kind = 'water' then
    raise exception 'Water can''t be upgraded.';
  end if;
  if placed.level >= 3 then
    raise exception 'That''s as big as it gets!';
  end if;
  cost := item.price * placed.level;
  if balance < cost then
    raise exception 'Not enough coins.';
  end if;
  update public.reef_items ri set level = ri.level + 1 where ri.id = placed.id;
  insert into public.coin_ledger (student_id, amount, reason, reef_catalog_id, reef_item_id)
  values (me, -cost, 'reef_purchase'::public.coin_reason, item.id, placed.id);
  return balance - cost;
end;
$$;

create function public.move_reef_item(reef_item uuid, at_x integer, at_y integer)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if at_x is null or at_y is null or at_x not between 0 and 400 or at_y not between 0 and 200 then
    raise exception 'Choose a spot on the reef.';
  end if;
  update public.reef_items ri set x = at_x, y = at_y
  where ri.id = reef_item and ri.owner_id = (select auth.uid()) and ri.x is not null
    and public.in_class(ri.class_id);
  if not found then
    raise exception 'Only the student who added it can move it.';
  end if;
end;
$$;

create function public.remove_reef_item(reef_item uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  placed public.reef_items;
begin
  select * into placed from public.reef_items ri where ri.id = reef_item for update;
  if not found or not public.teaches_class(placed.class_id) then
    raise exception 'Only the class''s teacher can remove reef items.';
  end if;
  -- Give back what each student paid for it (purchase and upgrades) before it goes.
  insert into public.coin_ledger (student_id, amount, reason, reef_catalog_id, reef_item_id)
  select cl.student_id, -sum(cl.amount), 'reef_refund'::public.coin_reason, placed.item_id, placed.id
  from public.coin_ledger cl
  where cl.reef_item_id = placed.id
  group by cl.student_id
  having sum(cl.amount) < 0;
  delete from public.reef_items ri where ri.id = placed.id;
end;
$$;

create function public.class_reef_items(target_class uuid)
returns table (
  id uuid,
  item_id text,
  x smallint,
  y smallint,
  level smallint,
  added_by text,
  mine boolean,
  spent integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select ri.id, ri.item_id, ri.x, ri.y, ri.level, p.display_name,
    ri.owner_id is not distinct from (select auth.uid()),
    coalesce((select -sum(cl.amount) from public.coin_ledger cl where cl.reef_item_id = ri.id), 0)::integer
  from public.reef_items ri
  left join public.profiles p on p.id = ri.owner_id
  where ri.class_id = target_class
    and (public.in_class(target_class) or public.teaches_class(target_class))
  order by ri.created_at;
$$;

revoke execute on function public.buy_reef_item(uuid, text, integer, integer) from public, anon;
revoke execute on function public.upgrade_reef_item(uuid) from public, anon;
revoke execute on function public.move_reef_item(uuid, integer, integer) from public, anon;
revoke execute on function public.remove_reef_item(uuid) from public, anon;
revoke execute on function public.class_reef_items(uuid) from public, anon;
grant execute on function public.buy_reef_item(uuid, text, integer, integer) to authenticated;
grant execute on function public.upgrade_reef_item(uuid) to authenticated;
grant execute on function public.move_reef_item(uuid, integer, integer) to authenticated;
grant execute on function public.remove_reef_item(uuid) to authenticated;
grant execute on function public.class_reef_items(uuid) to authenticated;
