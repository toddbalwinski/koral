-- Marking games, for teachers and for each student.
--
--   * game_instances.pinned / label / done_at: a teacher pins a game to the top of the list, labels it
--     (Quiz, Test, ...; students see the label) and marks it done: it moves to students' Finished but can
--     still be played (closing or archiving it stops play).
--   * student_folders / student_game_marks: each student's own folders, pins and archive for their
--     classes' games, seen only by them. Both hang off class_members, so leaving a class, being removed
--     from it (delete_student_data) or deleting the account takes them away.

-- Teachers ---------------------------------------------------------------------------------------------

alter table public.game_instances
  add column pinned boolean not null default false,
  add column label text check (label in ('quiz', 'test', 'review', 'homework', 'practice')),
  add column done_at timestamptz,
  -- The pair student_game_marks points at, so a mark always matches its game's class.
  add constraint game_instances_id_class unique (id, class_id);

-- Students ---------------------------------------------------------------------------------------------

create table public.student_folders (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null,
  student_id uuid not null default auth.uid(),
  name text not null check (char_length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  foreign key (class_id, student_id) references public.class_members (class_id, student_id) on delete cascade,
  unique (id, class_id, student_id)
);
create unique index student_folders_name
  on public.student_folders (student_id, class_id, lower(trim(name)));

create table public.student_game_marks (
  student_id uuid not null default auth.uid(),
  game_id uuid not null,
  class_id uuid not null,
  pinned boolean not null default false,
  archived_at timestamptz,
  folder_id uuid,
  primary key (student_id, game_id),
  foreign key (class_id, student_id) references public.class_members (class_id, student_id) on delete cascade,
  foreign key (game_id, class_id) references public.game_instances (id, class_id) on delete cascade,
  foreign key (folder_id, class_id, student_id)
    references public.student_folders (id, class_id, student_id) on delete set null (folder_id)
);
create index student_game_marks_game_idx on public.student_game_marks (game_id);
create index student_game_marks_folder_idx on public.student_game_marks (folder_id) where folder_id is not null;

alter table public.student_folders enable row level security;
alter table public.student_game_marks enable row level security;
revoke all on public.student_folders, public.student_game_marks from anon, authenticated;
grant select, insert, delete on public.student_folders, public.student_game_marks to authenticated;
grant update (name) on public.student_folders to authenticated;
-- game_id and class_id too: the app upserts, which sets every column it sends (RLS and the keys still hold).
grant update (game_id, class_id, pinned, archived_at, folder_id) on public.student_game_marks to authenticated;

-- Only the student themselves, in a class they're in (the foreign keys check that).
create policy "Students keep their own folders" on public.student_folders
  for all to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()));
create policy "Students keep their own marks" on public.student_game_marks
  for all to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()));
