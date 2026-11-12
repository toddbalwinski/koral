-- Reef starter: every student gets one free small building per class, so a new class's reef fills
-- up from day one. It's free (no ledger row), ignores class unlocks, and otherwise follows
-- buy_reef_item's rules: in the class, shop on, not paused, a free plot of the right size, the caps.

create table public.reef_starter_claims (
  student_id uuid not null references public.profiles (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (student_id, class_id)
);
alter table public.reef_starter_claims enable row level security;
create policy "Students see their own starter claims" on public.reef_starter_claims
  for select to authenticated using (student_id = (select auth.uid()));

create function public.claim_reef_starter(target_class uuid, item_id text, on_plot text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  item public.reef_catalog;
  plot public.reef_plots;
  enrolled integer;
begin
  perform public.reef_spender(target_class);
  if item_id not in ('bench', 'beach-ball', 'hammock', 'lantern') then
    raise exception 'That isn''t one of the starter buildings.';
  end if;
  select * into item from public.reef_catalog rc where rc.id = item_id;
  -- Same lock as buy_reef_item, so plots and caps hold when students claim at once.
  perform 1 from public.classes c where c.id = target_class for update;
  if exists (
    select 1 from public.reef_starter_claims s where s.student_id = me and s.class_id = target_class
  ) then
    raise exception 'You''ve already had your free starter on this reef.';
  end if;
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
  insert into public.reef_items (class_id, item_id, x, y, owner_id, plot_id)
  values (target_class, item.id, plot.x, plot.y, me, plot.id);
  insert into public.reef_starter_claims (student_id, class_id) values (me, target_class);
end;
$$;

revoke execute on function public.claim_reef_starter(uuid, text, text) from public, anon;
grant execute on function public.claim_reef_starter(uuid, text, text) to authenticated;
