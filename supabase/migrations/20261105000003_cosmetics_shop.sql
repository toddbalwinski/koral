-- Cosmetics shop (context/game-design.md §12).
--
--   cosmetic_items       The catalogue: fixed prices, no rarity, no random items, no limited stock.
--                        Mirrored by src/lib/cosmetics.ts (a unit test checks they match).
--   student_cosmetics    What each student owns.
--   student_equipped     One item per slot; no row means the classic look.
--   coin_ledger          Purchases are negative rows (reason 'purchase', with cosmetic_id).
--   buy_cosmetic(item)   Checks the balance and records the purchase in one transaction. The
--                        student's profile row is locked first, so two buys at once run one after the
--                        other and the balance never goes negative.
--   equip_cosmetic(slot, item)
--                        Wears an owned item in its slot; null goes back to the classic look.
--   classes.rewards_enabled
--                        Teachers can hide coins and the shop for a class; coins still accrue.
--
-- Nobody writes these tables directly; students read the catalogue and their own rows.

create table public.cosmetic_items (
  id text primary key,
  slot text not null,
  name text not null,
  price integer not null check (price > 0)
);

insert into public.cosmetic_items (id, slot, name, price) values
  ('shell-sunset', 'reef-shell', 'Sunset shell', 60),
  ('shell-galaxy', 'reef-shell', 'Galaxy shell', 100),
  ('sail-striped', 'boat-sail', 'Striped sail', 50),
  ('sail-rainbow', 'boat-sail', 'Rainbow sail', 90),
  ('hull-gold', 'boat-hull', 'Gold hull', 120),
  ('burst-pink', 'fish-burst', 'Pink bubbles', 40),
  ('burst-gold', 'fish-burst', 'Gold bubbles', 70),
  ('target-starfish', 'target-rings', 'Starfish target', 70),
  ('target-lifebuoy', 'target-rings', 'Lifebuoy target', 70),
  ('cursor-coral', 'target-cursor', 'Coral crosshair', 40);

create table public.student_cosmetics (
  student_id uuid not null references public.profiles (id) on delete cascade,
  item_id text not null references public.cosmetic_items (id),
  bought_at timestamptz not null default now(),
  primary key (student_id, item_id)
);

create table public.student_equipped (
  student_id uuid not null references public.profiles (id) on delete cascade,
  slot text not null,
  item_id text not null references public.cosmetic_items (id),
  primary key (student_id, slot),
  foreign key (student_id, item_id) references public.student_cosmetics (student_id, item_id) on delete cascade
);

alter table public.coin_ledger
  add column cosmetic_id text references public.cosmetic_items (id),
  add constraint coin_ledger_item_only_for_purchase
    check ((reason::text = 'purchase') = (cosmetic_id is not null));

alter table public.classes add column rewards_enabled boolean not null default true;

alter table public.cosmetic_items enable row level security;
alter table public.student_cosmetics enable row level security;
alter table public.student_equipped enable row level security;

create policy "Anyone signed in reads the catalogue" on public.cosmetic_items
  for select to authenticated using (true);
create policy "Students read own items" on public.student_cosmetics
  for select to authenticated using (student_id = (select auth.uid()));
create policy "Students read own equipped items" on public.student_equipped
  for select to authenticated using (student_id = (select auth.uid()));

revoke insert, update, delete on public.cosmetic_items from anon, authenticated;
revoke insert, update, delete on public.student_cosmetics from anon, authenticated;
revoke insert, update, delete on public.student_equipped from anon, authenticated;

create function public.buy_cosmetic(item_id text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  me uuid := (select auth.uid());
  item public.cosmetic_items;
  balance integer;
begin
  -- One purchase at a time per student.
  perform 1 from public.profiles p where p.id = me and p.role = 'student' for update;
  if not found then
    raise exception 'Only students can buy items.';
  end if;
  select * into item from public.cosmetic_items ci where ci.id = item_id;
  if not found then
    raise exception 'No such item.';
  end if;
  if exists (select 1 from public.student_cosmetics sc where sc.student_id = me and sc.item_id = item_id) then
    raise exception 'You already have that.';
  end if;
  select coalesce(sum(cl.amount), 0) into balance from public.coin_ledger cl where cl.student_id = me;
  if balance < item.price then
    raise exception 'Not enough coins.';
  end if;
  insert into public.student_cosmetics (student_id, item_id) values (me, item.id);
  insert into public.coin_ledger (student_id, amount, reason, cosmetic_id)
  values (me, -item.price, 'purchase'::public.coin_reason, item.id);
  return balance - item.price;
end;
$$;

create function public.equip_cosmetic(slot text, item_id text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  me uuid := (select auth.uid());
begin
  if item_id is null then
    delete from public.student_equipped se where se.student_id = me and se.slot = slot;
    return;
  end if;
  if not exists (
    select 1 from public.student_cosmetics sc where sc.student_id = me and sc.item_id = item_id
  ) then
    raise exception 'You don''t have that item.';
  end if;
  if (select ci.slot from public.cosmetic_items ci where ci.id = item_id) <> slot then
    raise exception 'That item is not for that slot.';
  end if;
  insert into public.student_equipped (student_id, slot, item_id) values (me, slot, item_id)
  on conflict on constraint student_equipped_pkey do update set item_id = excluded.item_id;
end;
$$;

revoke execute on function public.buy_cosmetic(text) from public, anon;
revoke execute on function public.equip_cosmetic(text, text) from public, anon;
grant execute on function public.buy_cosmetic(text) to authenticated;
grant execute on function public.equip_cosmetic(text, text) to authenticated;
