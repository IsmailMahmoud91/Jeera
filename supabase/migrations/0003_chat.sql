-- In-app groups. Every building with an approved group gets a chat room inside Jeera,
-- and every area gets a community room shared by the approved residents of its buildings.
-- A WhatsApp group becomes an optional extra instead of a requirement.

-- ---------------------------------------------------------------- WhatsApp is optional

alter table public.groups alter column invite_link drop not null;

alter table public.join_requests drop constraint create_needs_link;
-- Only the person starting a group may attach a link; a join request never carries one.
alter table public.join_requests
  add constraint join_has_no_link check (mode = 'create' or invite_link is null);

-- ---------------------------------------------------------------- names shown in chat

-- Phones are never shown to neighbours. People pick the name they want to appear with.
alter table public.profiles
  add column display_name text check (char_length(btrim(display_name)) between 2 and 40);

create function public.set_display_name(p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if char_length(v_name) not between 2 and 40 then
    raise exception 'name must be 2 to 40 characters' using errcode = '22023';
  end if;
  update public.profiles set display_name = v_name where id = auth.uid();
  return v_name;
end $$;

create function public.get_display_name() returns text
language sql stable security definer set search_path = public as $$
  select p.display_name from public.profiles p where p.id = auth.uid()
$$;

-- ---------------------------------------------------------------- who belongs where

create function public.is_building_member(p_building uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.join_requests r
    where r.building_id = p_building and r.user_id = auth.uid() and r.status = 'approved'
  )
$$;

create function public.is_area_member(p_city text, p_area text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.join_requests r
    join public.buildings b on b.id = r.building_id
    where r.user_id = auth.uid() and r.status = 'approved' and b.city = p_city and b.area = p_area
  )
$$;

-- ---------------------------------------------------------------- rooms

create table public.chat_rooms (
  id          uuid primary key default gen_random_uuid(),
  -- A building room has building_id; an area (community) room has city and area.
  building_id uuid unique references public.buildings (id) on delete cascade,
  city        text,
  area        text,
  created_at  timestamptz not null default now(),
  constraint one_scope check (
    (building_id is not null and city is null and area is null)
    or (building_id is null and city is not null and area is not null)
  ),
  foreign key (city, area) references public.areas (city, name) on update cascade
);

create unique index chat_rooms_area_idx on public.chat_rooms (city, area) where building_id is null;

create function public.can_access_room(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when c.building_id is not null then public.is_building_member(c.building_id)
      else public.is_area_member(c.city, c.area)
    end
    from public.chat_rooms c where c.id = p_room
  ), false) or public.is_staff()
$$;

/** Staff, or the admin of the building a room belongs to. Area rooms are moderated by staff. */
create function public.can_moderate_room(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() or coalesce((
    select public.is_group_admin(c.building_id) from public.chat_rooms c
    where c.id = p_room and c.building_id is not null
  ), false)
$$;

-- ---------------------------------------------------------------- messages

create table public.chat_messages (
  id         uuid primary key default gen_random_uuid(),
  room_id    uuid not null references public.chat_rooms (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body       text check (char_length(body) <= 2000),
  -- Object name inside the private "chat" bucket: "<room id>/<user id>/<file>".
  image_path text,
  reply_to   uuid references public.chat_messages (id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- A message says something or shows something, unless it has been deleted.
  constraint has_content check (
    deleted_at is not null or nullif(btrim(coalesce(body, '')), '') is not null or image_path is not null
  )
);

create index chat_messages_room_idx on public.chat_messages (room_id, created_at desc);

create function public.message_is_in_room(p_message uuid, p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chat_messages m where m.id = p_message and m.room_id = p_room)
$$;

alter table public.chat_rooms enable row level security;
alter table public.chat_messages enable row level security;

create policy "members see their rooms" on public.chat_rooms
  for select to authenticated using (public.can_access_room(id));

create policy "members read messages" on public.chat_messages
  for select to authenticated using (public.can_access_room(room_id));

create policy "members write as themselves" on public.chat_messages
  for insert to authenticated with check (
    user_id = auth.uid()
    and deleted_at is null
    and public.can_access_room(room_id)
    and (image_path is null or image_path like room_id::text || '/' || auth.uid()::text || '/%')
    and (reply_to is null or public.message_is_in_room(reply_to, room_id))
  );
-- No UPDATE or DELETE policy: messages change only through delete_chat_message().

-- ---------------------------------------------------------------- actions

-- The caller's rooms: one per building they were approved in, and one per area those
-- buildings are in. Rooms are created the first time someone who belongs asks for them.
create function public.my_chat_rooms()
returns table (
  id uuid, kind text, building_id uuid, title text, subtitle text,
  last_text text, last_at timestamptz
)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  insert into public.chat_rooms (building_id)
    select distinct r.building_id from public.join_requests r
    where r.user_id = auth.uid() and r.status = 'approved'
  on conflict (building_id) do nothing;

  insert into public.chat_rooms (city, area)
    select distinct b.city, b.area
    from public.join_requests r join public.buildings b on b.id = r.building_id
    where r.user_id = auth.uid() and r.status = 'approved'
  on conflict (city, area) where building_id is null do nothing;

  return query
    select c.id,
           case when c.building_id is not null then 'building' else 'area' end,
           c.building_id,
           case when c.building_id is not null then b.building_label || ' · ' || b.place
                else 'جيران ' || c.area end,
           case when c.building_id is not null then b.area || ' · ' || b.city
                else c.city end,
           (select case when m.image_path is not null and nullif(btrim(coalesce(m.body, '')), '') is null
                        then 'صورة' else m.body end
              from public.chat_messages m
             where m.room_id = c.id and m.deleted_at is null
             order by m.created_at desc limit 1),
           (select max(m.created_at) from public.chat_messages m where m.room_id = c.id)
    from public.chat_rooms c
    left join public.buildings b on b.id = c.building_id
    where (c.building_id is not null and public.is_building_member(c.building_id))
       or (c.building_id is null and public.is_area_member(c.city, c.area))
    order by (c.building_id is null), 7 desc nulls last;
end $$;

-- A page of a room's messages, newest first, with the name each sender chose and a short
-- label saying where they live (their unit in a building room, their building in an area room).
create function public.get_chat_messages(p_room uuid, p_before timestamptz default null, p_limit integer default 60)
returns table (
  id uuid, user_id uuid, sender_name text, sender_tag text, mine boolean, can_delete boolean,
  body text, image_path text, deleted boolean, created_at timestamptz,
  reply_id uuid, reply_sender text, reply_text text
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_building uuid;
  v_city text;
  v_area text;
  v_moderator boolean;
begin
  if not public.can_access_room(p_room) then
    raise exception 'not a member of this room' using errcode = '42501';
  end if;
  select c.building_id, c.city, c.area into v_building, v_city, v_area
    from public.chat_rooms c where c.id = p_room;
  v_moderator := public.can_moderate_room(p_room);

  return query
    select m.id, m.user_id,
           coalesce(p.display_name, 'جار'),
           coalesce((
             select case when v_building is not null then r.unit_type || ' ' || r.unit
                         else b.building_label || ' · ' || b.place end
             from public.join_requests r join public.buildings b on b.id = r.building_id
             where r.user_id = m.user_id and r.status = 'approved'
               and (r.building_id = v_building or (v_building is null and b.city = v_city and b.area = v_area))
             order by r.created_at limit 1
           ), ''),
           m.user_id = auth.uid(),
           m.deleted_at is null and (m.user_id = auth.uid() or v_moderator),
           case when m.deleted_at is null then m.body end,
           case when m.deleted_at is null then m.image_path end,
           m.deleted_at is not null,
           m.created_at,
           q.id,
           case when q.id is not null then coalesce(qp.display_name, 'جار') end,
           case when q.id is null then null
                when q.deleted_at is not null then 'رسالة اتمسحت'
                when nullif(btrim(coalesce(q.body, '')), '') is null then 'صورة'
                else left(q.body, 120) end
    from public.chat_messages m
    left join public.profiles p on p.id = m.user_id
    left join public.chat_messages q on q.id = m.reply_to
    left join public.profiles qp on qp.id = q.user_id
    where m.room_id = p_room and (p_before is null or m.created_at < p_before)
    order by m.created_at desc
    limit least(greatest(coalesce(p_limit, 60), 1), 100);
end $$;

-- Removes a message's content. Its author can, and so can the room's moderators.
-- Returns the image it carried, so the caller can remove the file too.
create function public.delete_chat_message(p_message uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  m public.chat_messages;
begin
  select * into m from public.chat_messages where id = p_message for update;
  if not found then
    raise exception 'message not found' using errcode = 'P0002';
  end if;
  if not (m.user_id = auth.uid() or public.can_moderate_room(m.room_id)) then
    raise exception 'not allowed to delete this message' using errcode = '42501';
  end if;
  update public.chat_messages
    set body = null, image_path = null, deleted_at = coalesce(deleted_at, now())
    where id = m.id;
  return m.image_path;
end $$;

revoke execute on function public.set_display_name(text) from public, anon;
revoke execute on function public.get_display_name() from public, anon;
revoke execute on function public.my_chat_rooms() from public, anon;
revoke execute on function public.get_chat_messages(uuid, timestamptz, integer) from public, anon;
revoke execute on function public.delete_chat_message(uuid) from public, anon;
grant execute on function public.set_display_name(text) to authenticated;
grant execute on function public.get_display_name() to authenticated;
grant execute on function public.my_chat_rooms() to authenticated;
grant execute on function public.get_chat_messages(uuid, timestamptz, integer) to authenticated;
grant execute on function public.delete_chat_message(uuid) to authenticated;

-- ---------------------------------------------------------------- chat images

insert into storage.buckets (id, name, public) values ('chat', 'chat', false)
on conflict (id) do nothing;

-- The room a stored image belongs to, from its first folder. Null for anything malformed.
create function public.chat_object_room(p_name text) returns uuid
language plpgsql immutable set search_path = public as $$
begin
  return (storage.foldername(p_name))[1]::uuid;
exception when others then
  return null;
end $$;

create policy "chat image: members upload into their own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'chat'
    and public.can_access_room(public.chat_object_room(name))
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy "chat image: members of the room view" on storage.objects
  for select to authenticated using (
    bucket_id = 'chat' and public.can_access_room(public.chat_object_room(name))
  );

create policy "chat image: owner and moderators remove" on storage.objects
  for delete to authenticated using (
    bucket_id = 'chat'
    and ((storage.foldername(name))[2] = auth.uid()::text
         or public.can_moderate_room(public.chat_object_room(name)))
  );
