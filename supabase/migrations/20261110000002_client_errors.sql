-- Errors from classrooms (platform-plan P5). The app writes crashes, unhandled errors and
-- failed loads here so a failure is visible without a teacher reporting it. Kept in our own
-- database rather than a third-party service, so nothing about students leaves it.
--
-- Signed-in users can only add rows, and only as themselves. Nobody reads them through the
-- API; read them in the SQL editor:
--   select created_at, user_id, message, url from public.client_errors order by created_at desc limit 50;

create table public.client_errors (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  message text not null check (char_length(message) between 1 and 1000),
  stack text check (char_length(stack) <= 4000),
  url text check (char_length(url) <= 500),
  user_agent text check (char_length(user_agent) <= 300)
);

create index client_errors_created_at on public.client_errors (created_at desc);

alter table public.client_errors enable row level security;

create policy "Users report their own errors" on public.client_errors
  for insert to authenticated
  with check (user_id = (select auth.uid()));

revoke all on public.client_errors from anon, authenticated;
grant insert on public.client_errors to authenticated;
