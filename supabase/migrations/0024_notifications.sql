-- Notifications on the phone, and unread counts.
--
-- A new message, a new join request and an answer to one each become a push sent through
-- Expo's push service. Sending is asynchronous (pg_net) and never stops the action behind it:
-- if a push cannot be queued, the message or request still goes through.

create extension if not exists pg_net;

-- ---------------------------------------------------------------- phones

create table public.push_tokens (
  token      text primary key check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,100}\]$'),
  user_id    uuid not null references auth.users (id) on delete cascade,
  platform   text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);
-- No policies: nobody reads tokens from the app, not even their own.
alter table public.push_tokens enable row level security;

create function public.save_push_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  -- A phone belongs to whoever is signed in on it now.
  insert into public.push_tokens (token, user_id, platform) values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
  delete from public.push_tokens t
   where t.user_id = auth.uid()
     and t.token not in (select k.token from public.push_tokens k where k.user_id = auth.uid()
                          order by k.updated_at desc limit 5);
end $$;

create function public.drop_push_token(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid()
$$;

-- ---------------------------------------------------------------- what each person read and muted

create table public.chat_room_state (
  user_id      uuid not null references auth.users (id) on delete cascade,
  room_id      uuid not null references public.chat_rooms (id) on delete cascade,
  -- Null is the usual setting: a building's own chat notifies, a whole area's does not.
  muted        boolean,
  last_read_at timestamptz,
  primary key (user_id, room_id)
);
alter table public.chat_room_state enable row level security;

create function public.mark_room_read(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_access_room(p_room) then
    raise exception 'not a member of this room' using errcode = '42501';
  end if;
  insert into public.chat_room_state (user_id, room_id, last_read_at) values (auth.uid(), p_room, now())
  on conflict (user_id, room_id) do update set last_read_at = excluded.last_read_at;
end $$;

create function public.set_room_muted(p_room uuid, p_muted boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_access_room(p_room) then
    raise exception 'not a member of this room' using errcode = '42501';
  end if;
  insert into public.chat_room_state (user_id, room_id, muted) values (auth.uid(), p_room, p_muted)
  on conflict (user_id, room_id) do update set muted = excluded.muted;
end $$;

-- Everything written before today counts as read, so nobody opens the app to a pile of "new" messages.
insert into public.chat_room_state (user_id, room_id, last_read_at)
  select distinct r.user_id, c.id, now()
    from public.join_requests r
    join public.buildings b on b.id = r.building_id
    join public.chat_rooms c on c.building_id = b.id or (c.city = b.city and c.area = b.area)
   where r.status = 'approved'
on conflict do nothing;

-- The room list now also says how much is unread and whether the room is muted.
drop function public.my_chat_rooms();
create function public.my_chat_rooms()
returns table (
  id uuid, kind text, building_id uuid, title text, subtitle text,
  last_text text, last_at timestamptz, unread integer, muted boolean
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
           (select max(m.created_at) from public.chat_messages m where m.room_id = c.id),
           (select count(*)::integer from (
              select 1 from public.chat_messages m
               where m.room_id = c.id and m.user_id <> auth.uid() and m.deleted_at is null
                 -- Someone who never opened the room has missed what came after they joined.
                 and m.created_at > coalesce(s.last_read_at, (
                       select min(r.decided_at) from public.join_requests r
                         join public.buildings rb on rb.id = r.building_id
                        where r.user_id = auth.uid() and r.status = 'approved'
                          and (r.building_id = c.building_id or (rb.city = c.city and rb.area = c.area))), now())
               limit 100) missed),
           coalesce(s.muted, c.building_id is null)
    from public.chat_rooms c
    left join public.buildings b on b.id = c.building_id
    left join public.chat_room_state s on s.room_id = c.id and s.user_id = auth.uid()
    where (c.building_id is not null and public.is_building_member(c.building_id))
       or (c.building_id is null and public.is_area_member(c.city, c.area))
    order by (c.building_id is null), 7 desc nulls last;
end $$;

revoke execute on function public.save_push_token(text, text), public.drop_push_token(text),
  public.mark_room_read(uuid), public.set_room_muted(uuid, boolean), public.my_chat_rooms() from public, anon;
grant execute on function public.save_push_token(text, text), public.drop_push_token(text),
  public.mark_room_read(uuid), public.set_room_muted(uuid, boolean), public.my_chat_rooms() to authenticated;

-- ---------------------------------------------------------------- sending

-- Which phones each request to Expo was for, until its answer has been read.
create table public.push_sends (
  request_id bigint primary key,
  tokens     text[] not null,
  created_at timestamptz not null default now()
);
alter table public.push_sends enable row level security;

-- Forgets phones that Expo says no longer have the app.
create function public.forget_dead_phones() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_tokens t using (
    select s.tokens[ticket.n] as token
      from public.push_sends s
      join net._http_response a on a.id = s.request_id and a.status_code = 200
      cross join lateral jsonb_array_elements(a.content::jsonb -> 'data') with ordinality as ticket (answer, n)
     where ticket.answer #>> '{details,error}' = 'DeviceNotRegistered') dead
   where t.token = dead.token;
  delete from public.push_sends s
   where s.created_at < now() - interval '1 day' or exists (select 1 from net._http_response a where a.id = s.request_id);
end $$;

create function public.send_push(p_users uuid[], p_title text, p_body text, p_path text, p_channel text, p_tag text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  batch record;
begin
  begin
    perform public.forget_dead_phones();
  exception when others then
    raise warning 'push cleanup failed: %', sqlerrm;
  end;
  -- Expo takes at most 100 messages in one request.
  for batch in
    select array_agg(x.token order by x.n) as tokens,
           jsonb_agg(jsonb_build_object(
             'to', x.token, 'title', left(p_title, 120), 'body', left(p_body, 240), 'sound', 'default',
             'priority', 'high', 'channelId', p_channel, 'tag', p_tag, 'data', jsonb_build_object('path', p_path)
           ) order by x.n) as messages
      from (select t.token, row_number() over (order by t.token) as n
              from public.push_tokens t where t.user_id = any (p_users)) x
     group by (x.n - 1) / 100
  loop
    insert into public.push_sends (request_id, tokens) values (
      net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := batch.messages,
                    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb),
      batch.tokens);
  end loop;
end $$;

create function public.push_new_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c        public.chat_rooms;
  v_title  text;
  v_sender text;
  v_author uuid;
  v_users  uuid[];
begin
  select * into c from public.chat_rooms where id = new.room_id;
  select coalesce(p.display_name, 'جار') into v_sender from public.profiles p where p.id = new.user_id;
  select m.user_id into v_author from public.chat_messages m where m.id = new.reply_to;
  if c.building_id is not null then
    select b.building_label || ' · ' || b.place into v_title from public.buildings b where b.id = c.building_id;
  else
    v_title := 'جيران ' || c.area;
  end if;

  select array_agg(distinct r.user_id) into v_users
    from public.join_requests r
    join public.buildings b on b.id = r.building_id
    left join public.chat_room_state s on s.room_id = c.id and s.user_id = r.user_id
   where r.status = 'approved' and r.user_id <> new.user_id
     and (r.building_id = c.building_id or (c.building_id is null and b.city = c.city and b.area = c.area))
     -- A reply reaches the person it answers even in an area's chat, unless they muted it themselves.
     and not coalesce(s.muted, c.building_id is null and r.user_id is distinct from v_author);

  if v_users is not null then
    perform public.send_push(v_users, v_title, coalesce(v_sender, 'جار') || ': ' || public.chat_preview(new),
                             '/chat/' || c.id, 'chat', 'room-' || c.id);
  end if;
  return null;
exception when others then
  raise warning 'push for message % failed: %', new.id, sqlerrm;
  return null;
end $$;

create trigger chat_messages_push after insert on public.chat_messages
  for each row execute function public.push_new_message();

create function public.push_join_request() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_building text;
  v_admin    uuid;
begin
  select b.building_label || ' · ' || b.place into v_building from public.buildings b where b.id = new.building_id;
  if tg_op = 'INSERT' then
    select g.admin_id into v_admin from public.groups g where g.building_id = new.building_id;
    if v_admin is not null then
      perform public.send_push(array[v_admin], 'طلب انضمام جديد', new.unit_type || ' ' || new.unit || ' في ' || v_building,
                               '/admin/' || new.building_id, 'requests', 'request-' || new.id);
    end if;
  elsif new.status = 'approved' then
    perform public.send_push(array[new.user_id], 'اتقبلت في عمارتك', v_building || '. ادخل سلّم على جيرانك.',
                             '/status/' || new.id, 'requests', 'request-' || new.id);
  else
    perform public.send_push(array[new.user_id], 'طلبك ما اتقبلش', v_building || '. افتح جيرة تشوف السبب.',
                             '/status/' || new.id, 'requests', 'request-' || new.id);
  end if;
  return null;
exception when others then
  raise warning 'push for request % failed: %', new.id, sqlerrm;
  return null;
end $$;

-- Starting a new group is approved on the spot while the person watches, so it needs no push.
create trigger join_requests_push_new after insert on public.join_requests
  for each row when (new.mode = 'join' and new.status = 'pending') execute function public.push_join_request();
create trigger join_requests_push_answer after update of status on public.join_requests
  for each row when (new.mode = 'join' and old.status = 'pending' and new.status in ('approved', 'rejected'))
  execute function public.push_join_request();

revoke execute on function public.forget_dead_phones(), public.push_new_message(), public.push_join_request(),
  public.send_push(uuid[], text, text, text, text, text) from public, anon, authenticated;
