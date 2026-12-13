-- Organizing games, and remembering the walkthrough per account.
--
--   * game_folders: a teacher sorts a class's games into folders; students see the folder names as headings.
--   * game_instances.archived_at: an archived game leaves the teacher's list and the students' homes. Its
--     results stay, and students who played it still find it under Finished; nobody can start a new play of it.
--   * profiles.tours_seen: the walkthrough was remembered per browser, so it came back on every new device,
--     cleared browser or preview site. Now it belongs to the account.

-- Folders ----------------------------------------------------------------------------------------------

create table public.game_folders (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  -- The pair game_instances points at, so a game can only be in a folder of its own class.
  unique (id, class_id)
);
create unique index game_folders_class_name on public.game_folders (class_id, lower(trim(name)));

alter table public.game_folders enable row level security;
revoke all on public.game_folders from anon, authenticated;
grant select, insert, delete on public.game_folders to authenticated;
grant update (name) on public.game_folders to authenticated;

create policy "Class members read its folders" on public.game_folders
  for select to authenticated using (public.teaches_class(class_id) or public.in_class(class_id));
create policy "Teachers make folders" on public.game_folders
  for insert to authenticated with check (public.teaches_class(class_id));
create policy "Teachers rename folders" on public.game_folders
  for update to authenticated using (public.teaches_class(class_id)) with check (public.teaches_class(class_id));
create policy "Teachers delete folders" on public.game_folders
  for delete to authenticated using (public.teaches_class(class_id));

alter table public.game_instances
  add column folder_id uuid,
  add column archived_at timestamptz,
  add constraint game_instances_folder_fkey foreign key (folder_id, class_id)
    references public.game_folders (id, class_id) on delete set null (folder_id);
create index game_instances_folder_idx on public.game_instances (folder_id) where folder_id is not null;

-- An archived game takes no new plays (practice of missed questions is still fine, as for a closed game).
create function public.refuse_archived_play()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.practice_ids is null and exists (
    select 1 from public.game_instances where id = new.game_instance_id and archived_at is not null
  ) then
    raise exception 'Your teacher has put this game away.';
  end if;
  return new;
end;
$$;
revoke execute on function public.refuse_archived_play() from public, anon, authenticated;
create trigger play_sessions_refuse_archived
  before insert on public.play_sessions
  for each row execute function public.refuse_archived_play();

-- Walkthroughs -----------------------------------------------------------------------------------------

alter table public.profiles
  add column tours_seen text[] not null default '{}' check (tours_seen <@ array['teacher', 'student']);

-- Everyone who already has a class has been around: don't show them the first-visit walkthrough again.
update public.profiles p set tours_seen = array['teacher']
  where p.role = 'teacher' and exists (select 1 from public.classes c where c.teacher_id = p.id);
update public.profiles p set tours_seen = array['student']
  where p.role = 'student' and exists (select 1 from public.class_members m where m.student_id = p.id);

create function public.mark_tour_seen(tour text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
  set tours_seen = tours_seen || tour
  where id = (select auth.uid()) and not tour = any (tours_seen);
$$;
revoke execute on function public.mark_tour_seen(text) from public, anon;
grant execute on function public.mark_tour_seen(text) to authenticated;

-- Teacher names on students' class cards -----------------------------------------------------------------

-- Students can't read their teacher's profile; this gives them only the name, for the classes they're in.
create function public.my_class_teachers()
returns table (class_id uuid, teacher_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, t.display_name
  from public.class_members m
  join public.classes c on c.id = m.class_id
  join public.profiles t on t.id = c.teacher_id
  where m.student_id = (select auth.uid());
$$;
revoke execute on function public.my_class_teachers() from public, anon;
grant execute on function public.my_class_teachers() to authenticated;
