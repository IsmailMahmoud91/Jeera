-- Voice messages. A recording is stored like a chat image, in the private "chat" bucket
-- under "<room id>/<user id>/<file>", so the same membership rules already protect it.

alter table public.chat_messages
  add column audio_path    text,
  add column audio_seconds integer check (audio_seconds between 1 and 300);

alter table public.chat_messages drop constraint has_content;
alter table public.chat_messages add constraint has_content check (
  deleted_at is not null
  or nullif(btrim(coalesce(body, '')), '') is not null
  or image_path is not null
  or audio_path is not null
);
-- A voice message is only a recording: it has a length, and no picture or text with it.
alter table public.chat_messages add constraint audio_is_alone check (
  (audio_path is null and audio_seconds is null)
  or (audio_path is not null and audio_seconds is not null
      and image_path is null and nullif(btrim(coalesce(body, '')), '') is null)
);

drop policy "members write as themselves" on public.chat_messages;
create policy "members write as themselves" on public.chat_messages
  for insert to authenticated with check (
    user_id = auth.uid()
    and deleted_at is null
    and public.can_access_room(room_id)
    and (image_path is null or image_path like room_id::text || '/' || auth.uid()::text || '/%')
    and (audio_path is null or audio_path like room_id::text || '/' || auth.uid()::text || '/%')
    and (reply_to is null or public.message_is_in_room(reply_to, room_id))
  );

-- What a message looks like in one line, for room lists and quoted replies.
create function public.chat_preview(m public.chat_messages) returns text
language sql immutable as $$
  select case
    when m.deleted_at is not null then 'رسالة اتمسحت'
    when m.audio_path is not null then 'رسالة صوتية'
    when nullif(btrim(coalesce(m.body, '')), '') is null then 'صورة'
    else left(m.body, 120)
  end
$$;

create or replace function public.my_chat_rooms()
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
           (select public.chat_preview(m)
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

-- The page of messages now also carries the recording. Its shape changes, so it is replaced.
drop function public.get_chat_messages(uuid, timestamptz, integer);

create function public.get_chat_messages(p_room uuid, p_before timestamptz default null, p_limit integer default 60)
returns table (
  id uuid, user_id uuid, sender_name text, sender_tag text, mine boolean, can_delete boolean,
  body text, image_path text, audio_path text, audio_seconds integer,
  deleted boolean, created_at timestamptz,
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
           case when m.deleted_at is null then m.audio_path end,
           case when m.deleted_at is null then m.audio_seconds end,
           m.deleted_at is not null,
           m.created_at,
           q.id,
           case when q.id is not null then coalesce(qp.display_name, 'جار') end,
           case when q.id is not null then public.chat_preview(q) end
    from public.chat_messages m
    left join public.profiles p on p.id = m.user_id
    left join public.chat_messages q on q.id = m.reply_to
    left join public.profiles qp on qp.id = q.user_id
    where m.room_id = p_room and (p_before is null or m.created_at < p_before)
    order by m.created_at desc
    limit least(greatest(coalesce(p_limit, 60), 1), 100);
end $$;

revoke execute on function public.get_chat_messages(uuid, timestamptz, integer) from public, anon;
grant execute on function public.get_chat_messages(uuid, timestamptz, integer) to authenticated;

-- Deleting a message also forgets its recording. Returns the stored file it carried, if any.
create or replace function public.delete_chat_message(p_message uuid) returns text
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
    set body = null, image_path = null, audio_path = null, audio_seconds = null,
        deleted_at = coalesce(deleted_at, now())
    where id = m.id;
  return coalesce(m.image_path, m.audio_path);
end $$;
