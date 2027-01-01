-- Starting a group no longer waits for Jeera staff: the building's group exists the moment
-- the first resident asks for it, and that resident becomes its admin.
--
-- The trade-off is deliberate. Nobody checks the first resident's proof before they become
-- admin, so the proof is kept (not deleted) for staff to look at afterwards, and staff can
-- still remove a group that turns out to be fake.

create function public.auto_approve_new_group() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Lock the building row so two people starting the same group at once cannot both win.
  perform 1 from public.buildings where id = new.building_id for update;
  if public.building_has_group(new.building_id) then
    raise exception 'this building already has a group' using errcode = '23505';
  end if;

  insert into public.groups (building_id, admin_id, invite_link)
  values (new.building_id, new.user_id, new.invite_link);

  update public.buildings set members = 1, review_status = 'approved' where id = new.building_id;

  update public.join_requests set status = 'approved', decided_at = now() where id = new.id;
  return null;
end $$;

create trigger join_requests_auto_approve_new_group
  after insert on public.join_requests
  for each row when (new.mode = 'create' and new.status = 'pending')
  execute function public.auto_approve_new_group();

-- Requests that were already waiting when this rule arrived get the same treatment,
-- oldest first, one group per building.
do $$
declare
  r public.join_requests;
begin
  for r in
    select * from public.join_requests where mode = 'create' and status = 'pending' order by created_at
  loop
    if public.building_has_group(r.building_id) then
      update public.join_requests
        set status = 'rejected', decided_at = now(),
            reject_reason = 'اتعملت مجموعة للعمارة دي خلاص. ابعت طلب انضمام.'
        where id = r.id;
    else
      insert into public.groups (building_id, admin_id, invite_link)
      values (r.building_id, r.user_id, r.invite_link);
      update public.buildings set members = 1, review_status = 'approved' where id = r.building_id;
      update public.join_requests set status = 'approved', decided_at = now() where id = r.id;
    end if;
  end loop;
end $$;

-- The admin's own view of the optional WhatsApp link, and a way to set or clear it.
create function public.set_group_invite_link(p_building uuid, p_link text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_link text := nullif(btrim(coalesce(p_link, '')), '');
begin
  if not (public.is_group_admin(p_building) or public.is_staff()) then
    raise exception 'only the group admin can change the link' using errcode = '42501';
  end if;
  update public.groups set invite_link = v_link where building_id = p_building;
  return v_link;
end $$;

revoke execute on function public.set_group_invite_link(uuid, text) from public, anon;
grant execute on function public.set_group_invite_link(uuid, text) to authenticated;
