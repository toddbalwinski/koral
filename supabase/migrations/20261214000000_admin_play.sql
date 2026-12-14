-- Playing a game while viewing as a student. That view is read-only (api_pre_request), so start_play() and
-- submit_answer() can't run in it: the admin's browser grades the round itself, as a teacher's preview does, and
-- nothing is saved. Students' requests never carry answers, so the app asks for them here as the admin (without the
-- "view as" header). Read-only, and refused for everyone else.
create function public.admin_game_questions(target_game uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.admin_check();
  return (
    select gc.question_set
    from public.game_instances gi
    join public.game_content gc on gc.id = gi.content_id
    where gi.id = target_game
  );
end;
$$;
revoke execute on function public.admin_game_questions(uuid) from public, anon;
grant execute on function public.admin_game_questions(uuid) to authenticated;
