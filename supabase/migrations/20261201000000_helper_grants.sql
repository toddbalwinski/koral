-- Supabase security advisor (anon_security_definer_function_executable): the RLS helpers were
-- callable signed out through /rest/v1/rpc. They only ever answer for auth.uid(), so a signed-out
-- call learned nothing, but nothing signed out needs them: every policy that uses them is
-- `to authenticated`. Grant them to signed-in users only.
revoke execute on function public.in_class(uuid) from public, anon;
revoke execute on function public.is_my_student(uuid) from public, anon;
revoke execute on function public.is_teacher() from public, anon;
revoke execute on function public.teaches_class(uuid) from public, anon;
grant execute on function public.in_class(uuid) to authenticated;
grant execute on function public.is_my_student(uuid) to authenticated;
grant execute on function public.is_teacher() to authenticated;
grant execute on function public.teaches_class(uuid) to authenticated;

-- Performance advisor (unindexed_foreign_keys): class_reef_items() sums each reef item's spend from
-- coin_ledger by reef_item_id, once per item on every reef load.
create index if not exists coin_ledger_reef_item_idx on public.coin_ledger (reef_item_id);
