-- Fills the class named "ting*" with 25 fake students, plays, stars, coins, avatars and reef items,
-- so the reef and Insights aren't empty. Run as the postgres role (SQL editor or psql). Safe to
-- re-run: it first removes earlier fakes. Fakes use seed+N@example.test emails.
-- Remove them: supabase/seed/fake-class-remove.sql
-- Fakes can't sign in (no password); they exist to be looked at from the teacher's / your account.
-- Needs the class to have at least one game. Reef parts are skipped if their migrations aren't applied.

select setseed(0.42);

do $$
begin
  if to_regclass('public.reef_items') is not null then
    delete from public.reef_items where owner_id in (select id from auth.users where email like 'seed+%@example.test');
  end if;
end $$;
delete from auth.users where email like 'seed+%@example.test';

do $$
declare
  k uuid;
  names text[] := array['Maya Chen','Caleb Brooks','Ana Lopez','Ben Carter','Priya Nair','Leo Martin',
    'Zoe Adams','Omar Haddad','Ivy Nguyen','Noah Kim','Sofia Rossi','Eli Cohen','Ruby Walker',
    'Jaden Price','Mia Tanaka','Theo Young','Lena Fischer','Aiden Scott','Nora Ibrahim','Finn Murphy',
    'Hana Sato','Diego Ramos','Chloe Evans','Amir Khan','Grace Obi'];
  skill numeric[];
  sid uuid;
  g record;
  sess uuid;
  done_at timestamptz;
  total int;
  sc int;
  st int;
  n int;
  q int;
  species text[] := array['tang','clownfish','pufferfish','angelfish'];
  pats text[] := array['plain','stripes','spots'];
  accs text[] := array['sunglasses','bow-tie','top-hat','party-hat','crown','headphones'];
  cols text[] := array['#3b82f6','#f97316','#eab308','#22c55e','#ec4899','#8b5cf6','#14b8a6','#ef4444'];
  free_items text[] := array['seagrass','brain-coral','clownfish','starfish','blue-tang','treasure-chest'];
  item text;
  ritem uuid;
  price int;
  world boolean := to_regclass('public.reef_plots') is not null;
  tries int;
begin
  select id into k from public.classes where name ilike 'ting%' order by created_at limit 1;
  if k is null then
    raise exception 'No class named ting... found.';
  end if;
  if not exists (select 1 from public.game_instances where class_id = k) then
    raise exception 'The class has no games yet; make one first so there is something to have played.';
  end if;

  for n in 1..25 loop
    sid := gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, raw_app_meta_data,
                            created_at, updated_at)
    values (sid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            format('seed+%s@example.test', n), jsonb_build_object('full_name', names[n]),
            '{"provider":"email","providers":["email"]}', now(), now());
    update public.profiles set role = 'student', display_name = names[n] where id = sid;
    insert into public.class_members (class_id, student_id, joined_at)
    values (k, sid, now() - (random() * 30) * interval '1 day');
    -- Each student has a skill level; most have played most games.
    for g in select id, content_id from public.game_instances where class_id = k loop
      continue when random() < 0.2;
      total := 10;
      sc := least(total, greatest(0, round(total * (0.25 + random() * 0.45 + n % 5 * 0.07))::int));
      st := case when sc >= 9 then 3 when sc >= 7 then 2 when sc >= 4 then 1 else 0 end;
      sess := gen_random_uuid();
      done_at := now() - (random() * 10) * interval '1 day';
      insert into public.play_sessions (id, game_instance_id, student_id, content_id, score, total, stars,
                                        points, started_at, completed_at)
      values (sess, g.id, sid, g.content_id, sc, total, st, sc * 100,
              done_at - interval '5 minutes', done_at);
      for q in 1..sc loop
        insert into public.coin_ledger (student_id, game_id, session_id, amount, reason, question_id)
        values (sid, g.id, sess, 10, 'first_correct', 'seed-q' || q) on conflict do nothing;
      end loop;
      for q in 1..st loop
        insert into public.coin_ledger (student_id, game_id, session_id, amount, reason, star_level)
        values (sid, g.id, sess, 5, 'star_milestone', q) on conflict do nothing;
      end loop;
    end loop;
  end loop;

  -- Unlock the reef to match the class's stars.
  update public.classes c set reef_unlocked = greatest(c.reef_unlocked,
    public.reef_items_for(public.class_reef_average(c.id))) where c.id = k;

  -- Fish for the classmates (reef world migration).
  if to_regclass('public.student_avatars') is not null then
    insert into public.student_avatars (student_id, species, colour, pattern, accessory)
    select p.id, species[1 + (row_number() over ())::int % 4], cols[1 + (row_number() over ())::int % 8],
           pats[1 + (row_number() over ())::int % 3],
           case when (row_number() over ())::int % 3 = 0 then null else accs[1 + (row_number() over ())::int % 6] end
    from public.profiles p join auth.users u on u.id = p.id where u.email like 'seed+%@example.test';
  end if;

  -- Free reef decor bought with their own coins (reef shop migration): up to 3 each for 18 students.
  if to_regclass('public.reef_catalog') is not null then
    for sid in select id from auth.users where email like 'seed+%@example.test' order by email limit 18 loop
      for tries in 1..3 loop
        item := free_items[1 + floor(random() * 6)::int];
        select rc.price into price from public.reef_catalog rc
          where rc.id = item and rc.unlock <= (select reef_unlocked from public.classes where id = k);
        continue when price is null;
        continue when (select coalesce(sum(amount), 0) from public.coin_ledger where student_id = sid) < price;
        insert into public.reef_items (class_id, item_id, x, y, owner_id)
        values (k, item,
          -- Old picture (400 x 200) before the reef world migration, Home Reef after it.
          case when world then 2700 + floor(random() * 600)::int else 30 + floor(random() * 340)::int end,
          case when world then 1350 + floor(random() * 300)::int else 40 + floor(random() * 130)::int end,
          sid)
        returning id into ritem;
        insert into public.coin_ledger (student_id, amount, reason, reef_catalog_id, reef_item_id)
        values (sid, -price, 'reef_purchase', item, ritem);
      end loop;
    end loop;
  end if;
end $$;

select count(*) as fake_students from auth.users where email like 'seed+%@example.test';
