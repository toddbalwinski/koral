-- Security advisor (authenticated_security_definer_function_executable): game_is_mine() was callable
-- through /rest/v1/rpc. Only security-definer functions use it (get_game_for_play, start_play,
-- todays_review), and they run as the owner, so signed-in users don't need it directly. The other RLS
-- helpers stay callable: row level security policies run them as the signed-in user.
revoke execute on function public.game_is_mine(uuid) from authenticated;
