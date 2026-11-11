-- Removes everything fake-class.sql made (plays, coins, avatars cascade from the fake users;
-- their reef items are removed first because they would otherwise stay behind).
do $$
begin
  if to_regclass('public.reef_items') is not null then
    delete from public.reef_items where owner_id in (select id from auth.users where email like 'seed+%@example.test');
  end if;
end $$;
delete from auth.users where email like 'seed+%@example.test';
