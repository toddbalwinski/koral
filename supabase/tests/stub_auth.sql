-- Stand-ins for the parts of Supabase the migrations rely on, so the schema can be tested
-- on a plain Postgres. Run once on an empty database BEFORE the migrations.
--   auth.users / auth.uid()   the login tables and "who is calling" function
--   anon / authenticated      the API roles
--   service_role              what edge functions use with the service key
--   default privileges        Supabase grants these roles access to new objects; the migrations
--                             then revoke what must stay private, and the tests check that.

create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb,
  raw_app_meta_data jsonb,
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz
);
-- The tests say who is calling with request.uid; like Supabase's, the JWT claims win when set (view as).
create function auth.uid() returns uuid
  language sql stable
  as $$ select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
    nullif(current_setting('request.uid', true), '')
  )::uuid $$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end $$;

grant usage on schema public, auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
