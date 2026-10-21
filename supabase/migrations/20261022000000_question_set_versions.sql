-- Editing question sets without rewriting history.
--
-- Plays are graded against one game_content row (play_sessions.content_id), so a
-- row must not change once anyone has played it. save_question_set() edits a set in
-- place until its first play. After that it saves a new version, points every game
-- that used the old version at the new one, and archives the old version. Past
-- play_answers keep pointing at the version they were graded against.

alter table public.game_content add column archived_at timestamptz;

-- All edits go through save_question_set().
drop policy "Teachers update own content" on public.game_content;
revoke update on public.game_content from anon, authenticated;

-- Saves new contents for one of the caller's question sets. Returns the id of the
-- row that now holds them: the same id, or a new one if the set had been played.
create function public.save_question_set(content_id uuid, new_title text, new_question_set jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_variable
declare
  existing public.game_content;
  new_id uuid;
begin
  select * into existing
  from public.game_content gc
  where gc.id = content_id and gc.teacher_id = (select auth.uid())
  for update;
  if not found then
    raise exception 'Question set not found.';
  end if;
  if existing.archived_at is not null then
    raise exception 'These questions were changed somewhere else. Reload and try again.';
  end if;

  if not exists (select 1 from public.play_sessions ps where ps.content_id = existing.id) then
    update public.game_content gc
    set title = new_title, question_set = new_question_set
    where gc.id = existing.id;
    return existing.id;
  end if;

  insert into public.game_content (teacher_id, worksheet_id, title, question_set)
  values (existing.teacher_id, existing.worksheet_id, new_title, new_question_set)
  returning id into new_id;

  update public.game_instances gi set content_id = new_id where gi.content_id = existing.id;
  update public.game_content gc set archived_at = now() where gc.id = existing.id;

  return new_id;
end;
$$;

revoke execute on function public.save_question_set(uuid, text, jsonb) from public, anon;
grant execute on function public.save_question_set(uuid, text, jsonb) to authenticated;
