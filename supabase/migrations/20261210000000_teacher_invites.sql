-- Teacher invites (issue #128, defect D1): a new account can no longer make itself a teacher.
--   Becoming a teacher needs an invite code from an existing teacher: unused, unexpired, and used up when
--   it's taken (the row is locked, so two people can't share one). Choosing student needs no code. The
--   role is still set once; accounts that are already teachers keep it.
--   Wrong invite codes are limited like wrong class codes: 10 per account in 15 minutes.
--   The first teacher on a fresh project is made by hand (context/deploy.md, "The first teacher").

create table public.teacher_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz
);
create index teacher_invites_creator on public.teacher_invites (created_by);
create index teacher_invites_used_by on public.teacher_invites (used_by);

-- A teacher reads the invites they made; only the functions below write.
alter table public.teacher_invites enable row level security;
revoke all on public.teacher_invites from anon, authenticated;
grant select on public.teacher_invites to authenticated;
create policy "Teachers read their own invites" on public.teacher_invites
  for select to authenticated
  using (created_by = (select auth.uid()));

-- Wrong invite codes, for the limit; written and read only by set_my_role.
create table public.invite_attempts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  tried_at timestamptz not null default now()
);
create index invite_attempts_user_time on public.invite_attempts (user_id, tried_at);
alter table public.invite_attempts enable row level security;
revoke all on public.invite_attempts from anon, authenticated;

-- A new invite code, for a teacher to pass on. At most 10 open (unused, unexpired) at a time.
create function public.create_teacher_invite()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  max_open constant integer := 10;
  fresh text;
begin
  if not public.is_teacher() then
    raise exception 'Only teachers can invite teachers.';
  end if;
  -- One at a time per teacher, so parallel calls can't pass the cap together.
  perform 1 from public.profiles where id = me for update;
  if (
    select count(*) from public.teacher_invites
    where created_by = me and used_by is null and expires_at > now()
  ) >= max_open then
    raise exception 'You have % open invites. Wait for one to be used or to run out.', max_open;
  end if;
  loop
    -- 8 characters with no look-alikes (no I, L, O, 0, 1): 31^8, about 850 billion codes.
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', floor(random() * 31)::int + 1, 1), '')
      into fresh from generate_series(1, 8);
    begin
      insert into public.teacher_invites (code, created_by) values (fresh, me);
      return fresh;
    exception when unique_violation then
      -- Taken already; try another.
    end;
  end loop;
end;
$$;
revoke execute on function public.create_teacher_invite() from public, anon;
grant execute on function public.create_teacher_invite() to authenticated;

-- Sets the caller's role once. 'teacher' needs a valid invite code, which this uses up.
-- A wrong code returns null instead of raising, so the record of the attempt isn't rolled back
-- (the same as join_class); the app shows its own message.
drop function public.set_my_role(public.user_role);
create function public.set_my_role(new_role public.user_role, invite_code text default null)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  result public.profiles;
  invite public.teacher_invites;
  max_wrong constant integer := 10;
begin
  -- Locks the profile: one role choice at a time, so parallel guesses can't all slip under the limit.
  select * into result from public.profiles where id = me for update;
  if not found or result.role is not null then
    raise exception 'Your role is already set.';
  end if;

  if new_role = 'teacher' then
    delete from public.invite_attempts where user_id = me and tried_at < now() - interval '1 day';
    if (
      select count(*) from public.invite_attempts
      where user_id = me and tried_at > now() - interval '15 minutes'
    ) >= max_wrong then
      raise exception 'Too many tries. Wait a few minutes, then ask for a new invite code.';
    end if;

    -- Locked: if two people use one code at once, the second sees it used and gets nothing.
    select * into invite from public.teacher_invites
      where code = upper(trim(coalesce(invite_code, ''))) and used_by is null and expires_at > now()
      for update;
    if not found then
      insert into public.invite_attempts (user_id) values (me);
      return null;
    end if;
    update public.teacher_invites set used_by = me, used_at = now() where id = invite.id;
  end if;

  update public.profiles set role = new_role where id = me returning * into result;
  return result;
end;
$$;
revoke execute on function public.set_my_role(public.user_role, text) from public, anon;
grant execute on function public.set_my_role(public.user_role, text) to authenticated;
