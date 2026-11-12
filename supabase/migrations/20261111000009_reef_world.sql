-- The reef world (context/reef-world-design.md): a big world of districts with building plots.
--   reef_districts / reef_plots  The fixed layout, seeded from src/lib/reefWorld.ts (a test checks).
--   reef_catalog.size/district   Buildings have a size and go on a plot of that size; null size =
--                                free decor (anywhere inside a district). Water has no place.
--   reef_items.plot_id           The plot a building stands on (one building per plot per class).
--   buy_reef_item / move_reef_item  Now plot-aware; 8 things per student, 5 per enrolled student
--                                per class (40..200); refuse while the teacher has paused the reef.
--   student_avatars, class_avatars()  A student's fish, and the class's fish for ambient display.
--   reef_last_seen               When a student last looked at a class's reef ("new since...").
-- Existing reefs move into Home Reef: (x, y) on the old 400 x 200 picture becomes (2600 + 2x, 1300 + 2y).

create table public.reef_districts (
  id text primary key,
  name text not null,
  x smallint not null,
  y smallint not null,
  w smallint not null,
  h smallint not null
);
insert into public.reef_districts (id, name, x, y, w, h) values
  ('coral-gardens', 'Coral Gardens', 0, 0, 2000, 1000),
  ('sports-cove', 'Sports Cove', 2000, 0, 2000, 1000),
  ('wellness-grotto', 'Wellness Grotto', 4000, 0, 2000, 1000),
  ('arts-reef', 'Arts Reef', 0, 1000, 2000, 1000),
  ('home', 'Home Reef', 2000, 1000, 2000, 1000),
  ('cafe-row', 'Café Row', 4000, 1000, 2000, 1000),
  ('wreck-yard', 'Wreck Yard', 0, 2000, 2000, 1000),
  ('kelp-forest', 'Kelp Forest', 2000, 2000, 2000, 1000),
  ('deep-trench', 'Deep Trench', 4000, 2000, 2000, 1000);

create table public.reef_plots (
  id text primary key,
  district text not null references public.reef_districts (id),
  size text not null check (size in ('small', 'medium', 'large')),
  x smallint not null,
  y smallint not null
);
insert into public.reef_plots (id, district, size, x, y) values
  ('coral-gardens-1', 'coral-gardens', 'large', 500, 300),
  ('coral-gardens-2', 'coral-gardens', 'large', 1500, 300),
  ('coral-gardens-3', 'coral-gardens', 'medium', 300, 750),
  ('coral-gardens-4', 'coral-gardens', 'medium', 1000, 750),
  ('coral-gardens-5', 'coral-gardens', 'small', 1450, 760),
  ('coral-gardens-6', 'coral-gardens', 'small', 1650, 820),
  ('coral-gardens-7', 'coral-gardens', 'small', 1800, 600),
  ('coral-gardens-8', 'coral-gardens', 'small', 700, 880),
  ('sports-cove-1', 'sports-cove', 'large', 2500, 300),
  ('sports-cove-2', 'sports-cove', 'large', 3500, 300),
  ('sports-cove-3', 'sports-cove', 'medium', 2300, 750),
  ('sports-cove-4', 'sports-cove', 'medium', 3000, 750),
  ('sports-cove-5', 'sports-cove', 'small', 3450, 760),
  ('sports-cove-6', 'sports-cove', 'small', 3650, 820),
  ('sports-cove-7', 'sports-cove', 'small', 3800, 600),
  ('sports-cove-8', 'sports-cove', 'small', 2700, 880),
  ('wellness-grotto-1', 'wellness-grotto', 'large', 4500, 300),
  ('wellness-grotto-2', 'wellness-grotto', 'large', 5500, 300),
  ('wellness-grotto-3', 'wellness-grotto', 'medium', 4300, 750),
  ('wellness-grotto-4', 'wellness-grotto', 'medium', 5000, 750),
  ('wellness-grotto-5', 'wellness-grotto', 'small', 5450, 760),
  ('wellness-grotto-6', 'wellness-grotto', 'small', 5650, 820),
  ('wellness-grotto-7', 'wellness-grotto', 'small', 5800, 600),
  ('wellness-grotto-8', 'wellness-grotto', 'small', 4700, 880),
  ('arts-reef-1', 'arts-reef', 'large', 500, 1300),
  ('arts-reef-2', 'arts-reef', 'large', 1500, 1300),
  ('arts-reef-3', 'arts-reef', 'medium', 300, 1750),
  ('arts-reef-4', 'arts-reef', 'medium', 1000, 1750),
  ('arts-reef-5', 'arts-reef', 'small', 1450, 1760),
  ('arts-reef-6', 'arts-reef', 'small', 1650, 1820),
  ('arts-reef-7', 'arts-reef', 'small', 1800, 1600),
  ('arts-reef-8', 'arts-reef', 'small', 700, 1880),
  ('home-1', 'home', 'medium', 2400, 1700),
  ('home-2', 'home', 'medium', 3600, 1700),
  ('home-3', 'home', 'small', 2150, 1200),
  ('home-4', 'home', 'small', 3850, 1200),
  ('home-5', 'home', 'small', 2150, 1900),
  ('home-6', 'home', 'small', 3850, 1900),
  ('cafe-row-1', 'cafe-row', 'large', 4500, 1300),
  ('cafe-row-2', 'cafe-row', 'large', 5500, 1300),
  ('cafe-row-3', 'cafe-row', 'medium', 4300, 1750),
  ('cafe-row-4', 'cafe-row', 'medium', 5000, 1750),
  ('cafe-row-5', 'cafe-row', 'small', 5450, 1760),
  ('cafe-row-6', 'cafe-row', 'small', 5650, 1820),
  ('cafe-row-7', 'cafe-row', 'small', 5800, 1600),
  ('cafe-row-8', 'cafe-row', 'small', 4700, 1880),
  ('wreck-yard-1', 'wreck-yard', 'large', 500, 2300),
  ('wreck-yard-2', 'wreck-yard', 'large', 1500, 2300),
  ('wreck-yard-3', 'wreck-yard', 'medium', 300, 2750),
  ('wreck-yard-4', 'wreck-yard', 'medium', 1000, 2750),
  ('wreck-yard-5', 'wreck-yard', 'small', 1450, 2760),
  ('wreck-yard-6', 'wreck-yard', 'small', 1650, 2820),
  ('wreck-yard-7', 'wreck-yard', 'small', 1800, 2600),
  ('wreck-yard-8', 'wreck-yard', 'small', 700, 2880),
  ('kelp-forest-1', 'kelp-forest', 'large', 2500, 2300),
  ('kelp-forest-2', 'kelp-forest', 'large', 3500, 2300),
  ('kelp-forest-3', 'kelp-forest', 'medium', 2300, 2750),
  ('kelp-forest-4', 'kelp-forest', 'medium', 3000, 2750),
  ('kelp-forest-5', 'kelp-forest', 'small', 3450, 2760),
  ('kelp-forest-6', 'kelp-forest', 'small', 3650, 2820),
  ('kelp-forest-7', 'kelp-forest', 'small', 3800, 2600),
  ('kelp-forest-8', 'kelp-forest', 'small', 2700, 2880),
  ('deep-trench-1', 'deep-trench', 'large', 4500, 2300),
  ('deep-trench-2', 'deep-trench', 'large', 5500, 2300),
  ('deep-trench-3', 'deep-trench', 'medium', 4300, 2750),
  ('deep-trench-4', 'deep-trench', 'medium', 5000, 2750),
  ('deep-trench-5', 'deep-trench', 'small', 5450, 2760),
  ('deep-trench-6', 'deep-trench', 'small', 5650, 2820),
  ('deep-trench-7', 'deep-trench', 'small', 5800, 2600),
  ('deep-trench-8', 'deep-trench', 'small', 4700, 2880);

alter table public.reef_districts enable row level security;
alter table public.reef_plots enable row level security;
create policy "Anyone signed in reads the reef districts" on public.reef_districts
  for select to authenticated using (true);
create policy "Anyone signed in reads the reef plots" on public.reef_plots
  for select to authenticated using (true);
revoke insert, update, delete on public.reef_districts, public.reef_plots from anon, authenticated;

alter table public.reef_catalog
  add column size text check (size in ('small', 'medium', 'large')),
  add column district text not null default 'home' references public.reef_districts (id);

-- Where the earlier items are shown in the shop (they can still go in any district).
update public.reef_catalog rc set district = v.district
from (values
  ('seagrass', 'coral-gardens'),
  ('brain-coral', 'coral-gardens'),
  ('clownfish', 'coral-gardens'),
  ('starfish', 'coral-gardens'),
  ('staghorn-coral', 'coral-gardens'),
  ('blue-tang', 'kelp-forest'),
  ('kelp', 'kelp-forest'),
  ('sea-fan', 'coral-gardens'),
  ('seahorse', 'coral-gardens'),
  ('minnows', 'coral-gardens'),
  ('octopus', 'deep-trench'),
  ('sea-turtle', 'kelp-forest'),
  ('treasure-chest', 'wreck-yard'),
  ('sandcastle', 'home'),
  ('shipwreck', 'wreck-yard'),
  ('sunlit', 'home'),
  ('twilight', 'home'),
  ('glow-night', 'home')
) as v (id, district)
where rc.id = v.id;

insert into public.reef_catalog (id, kind, name, price, unlock, size, district) values
  ('bench', 'decor', 'Bench', 25, 1, 'small', 'home'),
  ('bubble-fountain', 'decor', 'Bubble fountain', 40, 2, 'small', 'home'),
  ('library', 'decor', 'Library', 130, 5, 'medium', 'home'),
  ('arcade', 'decor', 'Arcade', 140, 6, 'medium', 'home'),
  ('beach-ball', 'decor', 'Beach ball', 25, 1, 'small', 'sports-cove'),
  ('swim-lanes', 'decor', 'Swim lanes', 120, 5, 'medium', 'sports-cove'),
  ('skate-ramp', 'decor', 'Skate ramp', 140, 7, 'medium', 'sports-cove'),
  ('basketball-court', 'decor', 'Basketball court', 200, 9, 'large', 'sports-cove'),
  ('lantern', 'decor', 'Lantern', 30, 2, 'small', 'wellness-grotto'),
  ('meditation-garden', 'decor', 'Meditation garden', 100, 4, 'medium', 'wellness-grotto'),
  ('bubble-spa', 'decor', 'Bubble spa', 150, 7, 'medium', 'wellness-grotto'),
  ('yoga-studio', 'decor', 'Yoga studio', 180, 8, 'large', 'wellness-grotto'),
  ('painting-studio', 'decor', 'Painting studio', 110, 5, 'medium', 'arts-reef'),
  ('gallery', 'decor', 'Gallery', 190, 9, 'large', 'arts-reef'),
  ('concert-stage', 'decor', 'Concert stage', 250, 11, 'large', 'arts-reef'),
  ('ice-cream-cart', 'decor', 'Ice cream cart', 60, 2, 'small', 'cafe-row'),
  ('bakery', 'decor', 'Bakery', 110, 4, 'medium', 'cafe-row'),
  ('coffee-reef-cafe', 'decor', 'Coffee reef café', 160, 8, 'large', 'cafe-row'),
  ('lighthouse', 'decor', 'Lighthouse', 120, 6, 'medium', 'wreck-yard'),
  ('treasure-vault', 'decor', 'Treasure vault', 250, 12, 'large', 'wreck-yard'),
  ('hammock', 'decor', 'Hammock', 40, 1, 'small', 'kelp-forest'),
  ('kelp-treehouse', 'decor', 'Kelp treehouse', 100, 3, 'medium', 'kelp-forest'),
  ('observatory', 'decor', 'Observatory', 220, 10, 'large', 'deep-trench');

alter table public.classes add column reef_paused boolean not null default false;

alter table public.reef_items
  drop constraint reef_items_x_check,
  drop constraint reef_items_y_check,
  add column plot_id text references public.reef_plots (id),
  add column changed_at timestamptz not null default clock_timestamp();
update public.reef_items set x = 2600 + 2 * x, y = 1300 + 2 * y where x is not null;
alter table public.reef_items
  add constraint reef_items_x_check check (x between 0 and 6000),
  add constraint reef_items_y_check check (y between 0 and 3000);
create unique index reef_items_one_per_plot on public.reef_items (class_id, plot_id) where plot_id is not null;

-- "Changed" = bought or upgraded (the feed shows what's new since a student's last visit).
create function public.reef_item_changed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.level <> old.level then
    new.changed_at := clock_timestamp();
  end if;
  return new;
end;
$$;
create trigger reef_items_changed before update on public.reef_items
  for each row execute function public.reef_item_changed();

-- Same checks as before, plus: not while the teacher has paused the reef.
create or replace function public.reef_spender(target_class uuid)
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
  if exists (select 1 from public.classes c where c.id = target_class and c.reef_paused) then
    raise exception 'Your teacher has paused the reef for now.';
  end if;
  select coalesce(sum(cl.amount), 0) into balance from public.coin_ledger cl where cl.student_id = me;
  return balance;
end;
$$;

-- Internal: is (x, y) inside some district?
create function public.reef_in_a_district(at_x integer, at_y integer)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.reef_districts d
    where at_x >= d.x and at_x < d.x + d.w and at_y >= d.y and at_y < d.y + d.h
  );
$$;
revoke execute on function public.reef_in_a_district(integer, integer) from public, anon, authenticated;

drop function public.buy_reef_item(uuid, text, integer, integer);
create function public.buy_reef_item(
  target_class uuid, item_id text, at_x integer, at_y integer, on_plot text default null
)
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
  plot public.reef_plots;
  balance integer;
  unlocked smallint;
  placed public.reef_items;
  enrolled integer;
begin
  balance := public.reef_spender(target_class);
  select * into item from public.reef_catalog rc where rc.id = item_id;
  if not found then
    raise exception 'No such item.';
  end if;
  -- Lock the class so plots and limits hold when two students buy at once.
  select c.reef_unlocked into unlocked from public.classes c where c.id = target_class for update;
  if item.unlock > unlocked then
    raise exception 'The class hasn''t unlocked that yet.';
  end if;
  if item.kind = 'water' then
    at_x := null;
    at_y := null;
    on_plot := null;
  else
    if item.size is not null then
      select * into plot from public.reef_plots rp where rp.id = on_plot;
      if not found then
        raise exception 'Choose a plot for it.';
      end if;
      if plot.size <> item.size then
        raise exception 'That plot is the wrong size.';
      end if;
      if exists (select 1 from public.reef_items ri where ri.class_id = target_class and ri.plot_id = plot.id) then
        raise exception 'That spot is taken.';
      end if;
      at_x := plot.x;
      at_y := plot.y;
    else
      on_plot := null;
      if at_x is null or at_y is null or not public.reef_in_a_district(at_x, at_y) then
        raise exception 'Choose a spot on the reef.';
      end if;
    end if;
    if (
      select count(*) from public.reef_items ri join public.reef_catalog rc on rc.id = ri.item_id
      where ri.class_id = target_class and rc.kind <> 'water' and ri.owner_id = me
    ) >= 8 then
      raise exception 'You''ve added 8 things to this reef already. Upgrade one instead!';
    end if;
    select count(*) into enrolled from public.class_members cm where cm.class_id = target_class;
    if (
      select count(*) from public.reef_items ri join public.reef_catalog rc on rc.id = ri.item_id
      where ri.class_id = target_class and rc.kind <> 'water'
    ) >= least(greatest(5 * enrolled, 40), 200) then
      raise exception 'This reef is full. Upgrade something instead!';
    end if;
  end if;
  if balance < item.price then
    raise exception 'Not enough coins.';
  end if;
  insert into public.reef_items (class_id, item_id, x, y, owner_id, plot_id)
  values (target_class, item.id, at_x, at_y, me, on_plot)
  returning * into placed;
  insert into public.coin_ledger (student_id, amount, reason, reef_catalog_id, reef_item_id)
  values (me, -item.price, 'reef_purchase'::public.coin_reason, item.id, placed.id);
  return balance - item.price;
end;
$$;

drop function public.move_reef_item(uuid, integer, integer);
create function public.move_reef_item(reef_item uuid, at_x integer, at_y integer, on_plot text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  placed public.reef_items;
  item public.reef_catalog;
  plot public.reef_plots;
begin
  select * into placed from public.reef_items ri where ri.id = reef_item;
  if not found or placed.owner_id is distinct from (select auth.uid()) or placed.x is null
     or not public.in_class(placed.class_id) then
    raise exception 'Only the student who added it can move it.';
  end if;
  perform 1 from public.classes c where c.id = placed.class_id for update;
  if exists (select 1 from public.classes c where c.id = placed.class_id and c.reef_paused) then
    raise exception 'Your teacher has paused the reef for now.';
  end if;
  select * into item from public.reef_catalog rc where rc.id = placed.item_id;
  if item.size is not null then
    select * into plot from public.reef_plots rp where rp.id = on_plot;
    if not found then
      raise exception 'Choose a plot for it.';
    end if;
    if plot.size <> item.size then
      raise exception 'That plot is the wrong size.';
    end if;
    if exists (
      select 1 from public.reef_items ri
      where ri.class_id = placed.class_id and ri.plot_id = plot.id and ri.id <> placed.id
    ) then
      raise exception 'That spot is taken.';
    end if;
    update public.reef_items ri set x = plot.x, y = plot.y, plot_id = plot.id where ri.id = placed.id;
  else
    if at_x is null or at_y is null or not public.reef_in_a_district(at_x, at_y) then
      raise exception 'Choose a spot on the reef.';
    end if;
    update public.reef_items ri set x = at_x, y = at_y where ri.id = placed.id;
  end if;
end;
$$;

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
  changed_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select ri.id, ri.item_id, ri.x, ri.y, ri.level, p.display_name,
    ri.owner_id is not distinct from (select auth.uid()),
    coalesce((select -sum(cl.amount) from public.coin_ledger cl where cl.reef_item_id = ri.id), 0)::integer,
    ri.plot_id, ri.changed_at
  from public.reef_items ri
  left join public.profiles p on p.id = ri.owner_id
  where ri.class_id = target_class
    and (public.in_class(target_class) or public.teaches_class(target_class))
  order by ri.created_at;
$$;

create table public.student_avatars (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  species text not null check (species in ('tang', 'clownfish', 'pufferfish', 'angelfish')),
  colour text not null check (colour ~ '^#[0-9a-f]{6}$'),
  pattern text not null check (pattern in ('plain', 'stripes', 'spots')),
  accessory text check (accessory in ('sunglasses', 'bow-tie', 'top-hat', 'party-hat', 'crown', 'headphones'))
);
alter table public.student_avatars enable row level security;
create policy "Students read their own avatar" on public.student_avatars
  for select to authenticated using (student_id = (select auth.uid()));
create policy "Students add their own avatar" on public.student_avatars
  for insert to authenticated with check (student_id = (select auth.uid()));
create policy "Students change their own avatar" on public.student_avatars
  for update to authenticated using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()));

-- The class's fish, for the reef (classmates drift by; names are display names, shown first-name only).
create function public.class_avatars(target_class uuid)
returns table (student_id uuid, display_name text, species text, colour text, pattern text, accessory text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.student_id, p.display_name, a.species, a.colour, a.pattern, a.accessory
  from public.class_members cm
  join public.student_avatars a on a.student_id = cm.student_id
  join public.profiles p on p.id = cm.student_id
  where cm.class_id = target_class
    and (public.in_class(target_class) or public.teaches_class(target_class));
$$;

create table public.reef_last_seen (
  student_id uuid not null references public.profiles (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (student_id, class_id)
);
alter table public.reef_last_seen enable row level security;
create policy "Students keep their own last-seen times" on public.reef_last_seen
  for all to authenticated using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()));

revoke execute on function public.buy_reef_item(uuid, text, integer, integer, text) from public, anon;
revoke execute on function public.move_reef_item(uuid, integer, integer, text) from public, anon;
revoke execute on function public.class_reef_items(uuid) from public, anon;
revoke execute on function public.class_avatars(uuid) from public, anon;
grant execute on function public.buy_reef_item(uuid, text, integer, integer, text) to authenticated;
grant execute on function public.move_reef_item(uuid, integer, integer, text) to authenticated;
grant execute on function public.class_reef_items(uuid) to authenticated;
grant execute on function public.class_avatars(uuid) to authenticated;
