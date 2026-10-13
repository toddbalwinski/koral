-- Koral initial schema.
--
--   profiles        one row per auth user; role is chosen once on first sign-in
--   classes         owned by a teacher; students join with a 6-character code
--   class_members   which students are in which class
--   worksheets      a teacher's source material (upload or built in Koral)
--   game_content    a QuestionSet JSON document (see src/lib/types.ts)
--   game_instances  a game assigned to a class: which template + which content
--   play_sessions   one row per finished play, with the score
--
-- Every table has RLS enabled. Teachers only see their own classes and content.
-- Students only see classes they joined, the games in them, and their own scores.

-- Types --------------------------------------------------------------------

create type public.user_role as enum ('teacher', 'student');

-- Keep in sync with GAME_TEMPLATES in src/games/templates.ts.
create type public.game_template as enum ('target-shoot');

-- Tables -------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role, -- null until the user picks a role
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now()
);

create function public.generate_join_code()
returns text
language sql
volatile
set search_path = ''
as $$
  -- 31 characters with no look-alikes (no I, L, O, 0, 1).
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', floor(random() * 31)::int + 1, 1), '')
  from generate_series(1, 6);
$$;

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  grade_level smallint not null check (grade_level between 3 and 5),
  join_code text not null unique default public.generate_join_code(),
  created_at timestamptz not null default now()
);

create index classes_teacher_id_idx on public.classes (teacher_id);

create table public.class_members (
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);

create index class_members_student_id_idx on public.class_members (student_id);

create table public.worksheets (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  storage_path text, -- uploaded file in Storage; null for worksheets built in Koral
  created_at timestamptz not null default now()
);

create index worksheets_teacher_id_idx on public.worksheets (teacher_id);

create table public.game_content (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  worksheet_id uuid references public.worksheets (id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  -- QuestionSet JSON. Shape is validated in the app by parseQuestionSet(); the
  -- database only guarantees there is a non-empty questions array.
  question_set jsonb not null check (
    case
      when jsonb_typeof(question_set -> 'questions') = 'array'
        then jsonb_array_length(question_set -> 'questions') > 0
      else false
    end
  ),
  created_at timestamptz not null default now()
);

create index game_content_teacher_id_idx on public.game_content (teacher_id);

create table public.game_instances (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  content_id uuid not null references public.game_content (id) on delete restrict,
  template public.game_template not null,
  title text not null check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now()
);

create index game_instances_class_id_idx on public.game_instances (class_id);
create index game_instances_content_id_idx on public.game_instances (content_id);

create table public.play_sessions (
  id uuid primary key default gen_random_uuid(),
  game_instance_id uuid not null references public.game_instances (id) on delete cascade,
  student_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  score integer not null,
  total integer not null check (total > 0),
  started_at timestamptz not null,
  completed_at timestamptz not null default now(),
  check (score between 0 and total),
  check (completed_at >= started_at)
);

create index play_sessions_game_instance_id_idx on public.play_sessions (game_instance_id);
create index play_sessions_student_id_idx on public.play_sessions (student_id);

-- Profile creation ---------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 80)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users who signed in before this migration ran.
insert into public.profiles (id, display_name)
select id, left(coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', ''), 80)
from auth.users
on conflict (id) do nothing;

-- RLS helpers --------------------------------------------------------------
-- SECURITY DEFINER so policies can check membership without recursing through
-- each other's RLS. Each only answers questions about the calling user.

create function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'teacher'
  );
$$;

create function public.teaches_class(target_class uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.classes where id = target_class and teacher_id = (select auth.uid())
  );
$$;

create function public.in_class(target_class uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.class_members
    where class_id = target_class and student_id = (select auth.uid())
  );
$$;

create function public.is_my_student(target_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.class_members m
    join public.classes c on c.id = m.class_id
    where m.student_id = target_student and c.teacher_id = (select auth.uid())
  );
$$;

-- RPCs ---------------------------------------------------------------------

-- Sets the caller's role. Only works once: the role cannot be changed later.
create function public.set_my_role(new_role public.user_role)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.profiles;
begin
  update public.profiles
  set role = new_role
  where id = (select auth.uid()) and role is null
  returning * into result;

  if not found then
    raise exception 'Your role is already set.';
  end if;

  return result;
end;
$$;

-- Adds the calling student to the class with this join code.
create function public.join_class(code text)
returns public.classes
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.classes;
begin
  if not exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'student'
  ) then
    raise exception 'Only students can join a class.';
  end if;

  select * into target from public.classes where join_code = upper(trim(code));
  if not found then
    raise exception 'No class has that code.';
  end if;

  insert into public.class_members (class_id, student_id)
  values (target.id, (select auth.uid()))
  on conflict do nothing;

  return target;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_my_role(public.user_role) from public, anon;
revoke execute on function public.join_class(text) from public, anon;
grant execute on function public.set_my_role(public.user_role) to authenticated;
grant execute on function public.join_class(text) to authenticated;

-- Row Level Security -------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.worksheets enable row level security;
alter table public.game_content enable row level security;
alter table public.game_instances enable row level security;
alter table public.play_sessions enable row level security;

-- profiles: read your own row, and teachers read their students' rows.
-- Only display_name is updatable directly; role goes through set_my_role().
create policy "Users read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

create policy "Teachers read their students" on public.profiles
  for select to authenticated using (public.is_my_student(id));

create policy "Users update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

-- classes
create policy "Teachers read own classes" on public.classes
  for select to authenticated using (teacher_id = (select auth.uid()));

create policy "Students read joined classes" on public.classes
  for select to authenticated using (public.in_class(id));

create policy "Teachers create classes" on public.classes
  for insert to authenticated
  with check (teacher_id = (select auth.uid()) and public.is_teacher());

create policy "Teachers update own classes" on public.classes
  for update to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

create policy "Teachers delete own classes" on public.classes
  for delete to authenticated using (teacher_id = (select auth.uid()));

-- class_members: inserts only happen through join_class().
create policy "Teachers read their rosters" on public.class_members
  for select to authenticated using (public.teaches_class(class_id));

create policy "Students read own memberships" on public.class_members
  for select to authenticated using (student_id = (select auth.uid()));

create policy "Teachers remove students" on public.class_members
  for delete to authenticated using (public.teaches_class(class_id));

create policy "Students leave classes" on public.class_members
  for delete to authenticated using (student_id = (select auth.uid()));

-- worksheets: teacher-only.
create policy "Teachers read own worksheets" on public.worksheets
  for select to authenticated using (teacher_id = (select auth.uid()));

create policy "Teachers create worksheets" on public.worksheets
  for insert to authenticated
  with check (teacher_id = (select auth.uid()) and public.is_teacher());

create policy "Teachers update own worksheets" on public.worksheets
  for update to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

create policy "Teachers delete own worksheets" on public.worksheets
  for delete to authenticated using (teacher_id = (select auth.uid()));

-- game_content: teachers own it; students can read content for games in their classes.
create policy "Teachers read own content" on public.game_content
  for select to authenticated using (teacher_id = (select auth.uid()));

create policy "Students read content of their games" on public.game_content
  for select to authenticated using (
    exists (
      select 1 from public.game_instances gi
      where gi.content_id = game_content.id and public.in_class(gi.class_id)
    )
  );

create policy "Teachers create content" on public.game_content
  for insert to authenticated
  with check (
    teacher_id = (select auth.uid())
    and public.is_teacher()
    and (
      worksheet_id is null
      or exists (
        select 1 from public.worksheets w
        where w.id = worksheet_id and w.teacher_id = (select auth.uid())
      )
    )
  );

create policy "Teachers update own content" on public.game_content
  for update to authenticated
  using (teacher_id = (select auth.uid()))
  with check (
    teacher_id = (select auth.uid())
    and (
      worksheet_id is null
      or exists (
        select 1 from public.worksheets w
        where w.id = worksheet_id and w.teacher_id = (select auth.uid())
      )
    )
  );

create policy "Teachers delete own content" on public.game_content
  for delete to authenticated using (teacher_id = (select auth.uid()));

-- game_instances: teachers manage games in their classes, using their own content.
create policy "Teachers read their class games" on public.game_instances
  for select to authenticated using (public.teaches_class(class_id));

create policy "Students read their class games" on public.game_instances
  for select to authenticated using (public.in_class(class_id));

create policy "Teachers create class games" on public.game_instances
  for insert to authenticated
  with check (
    public.teaches_class(class_id)
    and exists (
      select 1 from public.game_content gc
      where gc.id = content_id and gc.teacher_id = (select auth.uid())
    )
  );

create policy "Teachers update class games" on public.game_instances
  for update to authenticated
  using (public.teaches_class(class_id))
  with check (
    public.teaches_class(class_id)
    and exists (
      select 1 from public.game_content gc
      where gc.id = content_id and gc.teacher_id = (select auth.uid())
    )
  );

create policy "Teachers delete class games" on public.game_instances
  for delete to authenticated using (public.teaches_class(class_id));

-- play_sessions: students record and read their own; teachers read their classes'.
-- No update or delete: a finished play is a permanent record.
create policy "Students read own plays" on public.play_sessions
  for select to authenticated using (student_id = (select auth.uid()));

create policy "Teachers read their class plays" on public.play_sessions
  for select to authenticated using (
    exists (
      select 1 from public.game_instances gi
      where gi.id = game_instance_id and public.teaches_class(gi.class_id)
    )
  );

create policy "Students record own plays" on public.play_sessions
  for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and exists (
      select 1 from public.game_instances gi
      where gi.id = game_instance_id and public.in_class(gi.class_id)
    )
  );
