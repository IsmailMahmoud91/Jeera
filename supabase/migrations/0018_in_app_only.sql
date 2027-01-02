-- All communication happens inside the app. The outside-group link can no longer be read, set or changed.
-- The stored column stays untouched: nothing is deleted here.
revoke execute on function public.get_invite_link(uuid) from authenticated;
revoke execute on function public.set_group_invite_link(uuid, text) from authenticated;
drop policy "admin rotates the invite link" on public.groups;
