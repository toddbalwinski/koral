-- Admins: Koral's own team, listed by email. An admin can see and manage every class, teacher and student,
-- and open the app as any teacher or student.
--
--   * admins holds the allowed emails. Only the database owner edits it (a migration or the SQL editor); the
--     app can't read or change it. is_admin() matches the caller's confirmed Google sign-in email.
--   * Admin reads and changes go through admin_*() functions, which check is_admin() first. No existing policy
--     gains an admin branch, so what teachers and students can reach is unchanged.
--   * "View as": the app sends the header x-koral-view-as with a person's id, and api_pre_request() (PostgREST's
--     db_pre_request hook) makes that one request run as them, if the caller is an admin. As a student the
--     request is read-only, so nobody's scores or coins change. As a teacher it can write, to fix things for them.
--   * admin_log records who did what, viewing included.

create table public.admins (
  email text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
insert into public.admins (email) values ('nadellasrikar@gmail.com'), ('zbernas757@gmail.com');

create table public.admin_log (
  id bigint generated always as identity primary key,
  admin_email text not null,
  action text not null,
  -- Never a person's name or email: person points at them, and empties when their account is deleted.
  detail text not null default '',
  person uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index admin_log_created_idx on public.admin_log (created_at desc);
create index admin_log_person_idx on public.admin_log (person);
alter table public.admin_log enable row level security;
revoke all on public.admin_log from anon, authenticated;

-- Internal: whether this account is an admin's. The email must be confirmed and come from Google, so nobody
-- can claim an admin's address with a password sign-up.
create function public.is_admin_account(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.admins a on a.email = lower(u.email)
    where u.id = person
      and u.email_confirmed_at is not null
      and coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb) ? 'google'
  );
$$;
revoke execute on function public.is_admin_account(uuid) from public, anon, authenticated;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin_account((select auth.uid()));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Internal: refuses anyone but an admin; with an action, records it.
create function public.admin_check(action text default null, detail text default '', person uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can do that.';
  end if;
  if action is not null then
    insert into public.admin_log (admin_email, action, detail, person)
    select lower(u.email), admin_check.action, coalesce(admin_check.detail, ''), p.id
    from auth.users u left join public.profiles p on p.id = admin_check.person
    where u.id = (select auth.uid());
  end if;
end;
$$;
revoke execute on function public.admin_check(text, text, uuid) from public, anon, authenticated;

-- View as ----------------------------------------------------------------------------------------------

-- Runs before every API request. Without the header it does nothing, so it can't get in anyone's way.
create function public.api_pre_request()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  target_text text := nullif(current_setting('request.headers', true), '')::json ->> 'x-koral-view-as';
  target uuid;
  target_role public.user_role;
begin
  if target_text is null then
    return;
  end if;
  if not public.is_admin() then
    raise exception 'Only admins can view as someone else.';
  end if;
  target := target_text::uuid;
  select role into target_role from public.profiles where id = target;
  if target_role is null or public.is_admin_account(target) then
    raise exception 'You can''t view as that person.';
  end if;
  if current_setting('request.path', true) like '%delete_my_account%' then
    raise exception 'Delete this account from the admin page instead.';
  end if;
  -- For this request only: auth.uid() answers with the person being viewed.
  perform set_config('request.jwt.claim.sub', target::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', target, 'role', 'authenticated', 'aud', 'authenticated')::text,
    true
  );
  if target_role = 'student' then
    perform set_config('transaction_read_only', 'on', true);
  end if;
end;
$$;
revoke execute on function public.api_pre_request() from public;
grant execute on function public.api_pre_request() to anon, authenticated;

-- Supabase's API role; a plain Postgres (CI) has no such role and skips this.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.api_pre_request() to service_role;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticator') then
    alter role authenticator set pgrst.db_pre_request = 'public.api_pre_request';
    notify pgrst, 'reload config';
  end if;
end $$;

-- Who the API thinks is calling: the app checks it before showing someone else's account, so a server
-- without the hook can never pass the admin's own data off as another person's.
create function public.who_am_i()
returns uuid
language sql
stable
set search_path = ''
as $$ select auth.uid() $$;
revoke execute on function public.who_am_i() from public, anon;
grant execute on function public.who_am_i() to authenticated;

-- Records that an admin is about to view someone's account.
create function public.admin_start_view(person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.profiles;
begin
  select * into target from public.profiles where id = person;
  perform public.admin_check('viewed as', '', person);
  if target.role is null or public.is_admin_account(person) then
    raise exception 'You can''t view as that person.';
  end if;
end;
$$;

-- todays_review() adds new misses to the list as it reads. Everything else the student's pages load only
-- reads, so this is the one that has to skip its write when an admin is looking (as in 20261112000003_learning_rewards.sql).
create or replace function public.todays_review()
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
  if current_setting('transaction_read_only') = 'off' then
    insert into public.review_items (student_id, game_id, question_id, due_on)
    select me, gi.id, pa.question_id, (max(ps.completed_at) at time zone 'utc')::date + 1
    from public.play_answers pa
    join public.play_sessions ps on ps.id = pa.session_id
    join public.game_instances gi on gi.id = ps.game_instance_id
    where ps.student_id = me and ps.practice_ids is null and ps.completed_at is not null
      and not pa.is_correct
    group by gi.id, pa.question_id
    on conflict do nothing;
  end if;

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

-- Reading ----------------------------------------------------------------------------------------------

create function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.admin_check();
  return jsonb_build_object(
    'teachers', (select count(*) from public.profiles where role = 'teacher'),
    'students', (select count(*) from public.profiles where role = 'student'),
    'noRole', (select count(*) from public.profiles where role is null),
    'newPeople', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'classes', (select count(*) from public.classes),
    'games', (select count(*) from public.game_instances),
    'plays', (select count(*) from public.play_sessions where completed_at is not null and practice_ids is null),
    'playsThisWeek', (
      select count(*) from public.play_sessions
      where completed_at > now() - interval '7 days' and practice_ids is null
    ),
    'errorsThisWeek', (select count(*) from public.client_errors where created_at > now() - interval '7 days'),
    'draftsToday', (select count(*) from public.worksheet_drafts where created_at > now() - interval '1 day'),
    'log', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'admin', l.admin_email, 'action', l.action, 'detail', l.detail, 'person', l.display_name, 'at', l.created_at
      ) order by l.id desc)
      from (
        select a.*, p.display_name from public.admin_log a left join public.profiles p on p.id = a.person
        order by a.id desc limit 20
      ) l
    ), '[]'::jsonb)
  );
end;
$$;

-- People, newest first: by name or email, and by role ('teacher', 'student', 'none', or null for all).
create function public.admin_people(search text default '', only_role text default null, page integer default 0)
returns table (
  id uuid,
  display_name text,
  email text,
  role public.user_role,
  is_admin boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  classes jsonb,
  plays bigint,
  total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  page_size constant integer := 50;
  wanted text := lower(trim(coalesce(search, '')));
begin
  perform public.admin_check();
  return query
    select p.id, p.display_name, u.email::text, p.role, public.is_admin_account(p.id), p.created_at, u.last_sign_in_at,
      -- The classes they teach, then the ones they're in.
      (
        select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'teaches', x.teaches)
          order by x.teaches desc, x.name), '[]'::jsonb)
        from (
          select c.id, c.name, true as teaches from public.classes c where c.teacher_id = p.id
          union all
          select c.id, c.name, false from public.class_members m
            join public.classes c on c.id = m.class_id where m.student_id = p.id
        ) x
      ),
      (select count(*) from public.play_sessions ps
        where ps.student_id = p.id and ps.completed_at is not null and ps.practice_ids is null),
      count(*) over ()
    from public.profiles p
    join auth.users u on u.id = p.id
    where (only_role is null or coalesce(p.role::text, 'none') = only_role)
      and (wanted = '' or position(wanted in lower(p.display_name)) > 0 or position(wanted in lower(u.email)) > 0)
    order by p.created_at desc, p.id
    limit page_size offset page_size * greatest(page, 0);
end;
$$;

-- Classes, newest first: by class name, code, or the teacher's name or email.
create function public.admin_classes(search text default '', page integer default 0)
returns table (
  id uuid,
  name text,
  grade_level smallint,
  join_code text,
  teacher_id uuid,
  teacher_name text,
  teacher_email text,
  students bigint,
  games bigint,
  plays_this_week bigint,
  created_at timestamptz,
  total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  page_size constant integer := 50;
  wanted text := lower(trim(coalesce(search, '')));
begin
  perform public.admin_check();
  return query
    select c.id, c.name, c.grade_level, c.join_code, c.teacher_id, p.display_name, u.email::text,
      (select count(*) from public.class_members m where m.class_id = c.id),
      (select count(*) from public.game_instances g where g.class_id = c.id),
      (select count(*) from public.play_sessions ps join public.game_instances g on g.id = ps.game_instance_id
        where g.class_id = c.id and ps.completed_at > now() - interval '7 days' and ps.practice_ids is null),
      c.created_at,
      count(*) over ()
    from public.classes c
    join public.profiles p on p.id = c.teacher_id
    join auth.users u on u.id = c.teacher_id
    where wanted = ''
      or position(wanted in lower(c.name)) > 0
      or lower(c.join_code) = wanted
      or position(wanted in lower(p.display_name)) > 0
      or position(wanted in lower(u.email)) > 0
    order by c.created_at desc, c.id
    limit page_size offset page_size * greatest(page, 0);
end;
$$;

create function public.admin_class_students(target_class uuid)
returns table (id uuid, display_name text, email text, joined_at timestamptz, plays bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.admin_check();
  return query
    select p.id, p.display_name, u.email::text, m.joined_at,
      (select count(*) from public.play_sessions ps join public.game_instances g on g.id = ps.game_instance_id
        where g.class_id = target_class and ps.student_id = p.id and ps.completed_at is not null and ps.practice_ids is null)
    from public.class_members m
    join public.profiles p on p.id = m.student_id
    join auth.users u on u.id = p.id
    where m.class_id = target_class
    order by lower(p.display_name), p.id;
end;
$$;

-- Changing ---------------------------------------------------------------------------------------------

-- Admins may move themselves between the two sides freely (their classes wait for them). Anyone else's
-- classes have to be dealt with first, so nobody is left teaching, or in, a class they can't open.
create function public.admin_set_role(person uuid, new_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.profiles;
begin
  select * into target from public.profiles where id = person for update;
  perform public.admin_check('changed role', 'to ' || new_role, person);
  if target.id is null then
    raise exception 'That person isn''t here any more.';
  end if;
  if not public.is_admin_account(person) then
    if new_role = 'student' and exists (select 1 from public.classes where teacher_id = person) then
      raise exception 'They teach a class. Give it to another teacher or delete it first.';
    end if;
    if new_role = 'teacher' and exists (select 1 from public.class_members where student_id = person) then
      raise exception 'They are a student in a class. Take them out of it first.';
    end if;
  end if;
  update public.profiles set role = new_role where id = person;
end;
$$;

create function public.admin_rename_person(person uuid, new_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_check('renamed', '', person);
  update public.profiles set display_name = new_name, name_flagged = false where id = person;
  if not found then
    raise exception 'That person isn''t here any more.';
  end if;
end;
$$;

-- Deletes the account and everything that belongs to it (a teacher's classes and their results too).
create function public.admin_delete_person(person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_check(
    'deleted account', (select p.role::text || ' ' || p.id from public.profiles p where p.id = person)
  );
  if public.is_admin_account(person) then
    raise exception 'An admin''s account can''t be deleted here.';
  end if;
  delete from auth.users where id = person;
  if not found then
    raise exception 'That person isn''t here any more.';
  end if;
end;
$$;

-- Renames a class, changes its grade, or gives it to another teacher. Its question sets go with it: the new
-- teacher has to be able to edit them. One the old teacher also uses in another class is copied instead.
create function public.admin_update_class(target_class uuid, new_name text, new_grade smallint, new_teacher uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  klass public.classes;
  set_id uuid;
  copy_id uuid;
begin
  select * into klass from public.classes where id = target_class for update;
  perform public.admin_check('changed class', klass.name);
  if klass.id is null then
    raise exception 'That class isn''t here any more.';
  end if;
  if new_teacher <> klass.teacher_id then
    if not exists (select 1 from public.profiles where id = new_teacher and role = 'teacher') then
      raise exception 'Choose a teacher to give the class to.';
    end if;
    for set_id in
      select g.content_id from public.game_instances g where g.class_id = target_class
      union
      select ps.content_id from public.play_sessions ps
        join public.game_instances g on g.id = ps.game_instance_id
        where g.class_id = target_class and ps.content_id is not null
    loop
      if exists (select 1 from public.game_instances where content_id = set_id and class_id <> target_class)
        or exists (
          select 1 from public.play_sessions ps join public.game_instances g on g.id = ps.game_instance_id
          where ps.content_id = set_id and g.class_id <> target_class
        )
      then
        insert into public.game_content (teacher_id, title, question_set, archived_at, subject, tags, created_at)
          select new_teacher, title, question_set, archived_at, subject, tags, created_at
          from public.game_content where id = set_id
          returning id into copy_id;
        update public.game_instances set content_id = copy_id where content_id = set_id and class_id = target_class;
        update public.play_sessions ps set content_id = copy_id
          from public.game_instances g
          where g.id = ps.game_instance_id and g.class_id = target_class and ps.content_id = set_id;
      else
        update public.game_content set teacher_id = new_teacher, worksheet_id = null where id = set_id;
      end if;
    end loop;
  end if;
  update public.classes
    set name = trim(new_name), grade_level = new_grade, teacher_id = new_teacher
    where id = target_class;
end;
$$;

create function public.admin_delete_class(target_class uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_check('deleted class', (select name from public.classes where id = target_class));
  delete from public.classes where id = target_class;
  if not found then
    raise exception 'That class isn''t here any more.';
  end if;
end;
$$;

create function public.admin_add_student(target_class uuid, student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_check('added to class', (select name from public.classes where id = target_class), student);
  if not exists (select 1 from public.profiles where id = student and role = 'student') then
    raise exception 'Only a student can be added to a class.';
  end if;
  insert into public.class_members (class_id, student_id) values (target_class, student) on conflict do nothing;
end;
$$;

-- Takes a student out of a class. Their results stay, as when their teacher removes them.
create function public.admin_remove_student(target_class uuid, student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_check('removed from class', (select name from public.classes where id = target_class), student);
  delete from public.class_members where class_id = target_class and student_id = student;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_start_view(uuid)',
    'admin_overview()',
    'admin_people(text, text, integer)',
    'admin_classes(text, integer)',
    'admin_class_students(uuid)',
    'admin_set_role(uuid, public.user_role)',
    'admin_rename_person(uuid, text)',
    'admin_delete_person(uuid)',
    'admin_update_class(uuid, text, smallint, uuid)',
    'admin_delete_class(uuid)',
    'admin_add_student(uuid, uuid)',
    'admin_remove_student(uuid, uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- purge_old_data: as in 20261210000001_ai_drafts.sql, and the admin log is kept for a year.
create or replace function public.purge_old_data()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.admin_log where created_at < now() - interval '1 year';
  delete from public.client_errors where created_at < now() - interval '90 days';
  delete from public.worksheet_drafts where created_at < now() - interval '30 days';
  delete from public.ai_calls where created_at < now() - interval '180 days';
  -- Only needed to check answer times while a play is going on.
  delete from public.play_question_starts qs
  using public.play_sessions ps
  where ps.id = qs.session_id and ps.completed_at < now() - interval '30 days';
$$;
