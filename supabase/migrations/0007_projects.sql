-- Projects: a compound, or a district of individually built buildings. People search these,
-- then open their own building inside one by its number. Building numbers are not published
-- anywhere, so a building's row is made the first time someone asks for it.

-- Greater Cairo now also covers Giza, the New Capital and Qalyubia.
alter table public.areas drop constraint areas_city_check;
alter table public.areas add constraint areas_city_check check (city in
  ('القاهرة الجديدة', 'القاهرة', 'الجيزة', 'الشيخ زايد', '٦ أكتوبر', 'العاصمة الجديدة', 'القليوبية'));

create table public.projects (
  id               uuid primary key default gen_random_uuid(),
  kind             public.building_kind not null,
  name             text not null check (char_length(name) between 1 and 120),
  name_ar          text not null default '' check (char_length(name_ar) <= 120),
  developer_id     uuid references public.developers (id) on delete set null,
  developer_search text not null default '',
  -- null: we do not know.
  status           text check (status in ('delivered', 'partial', 'under_construction')),
  city             text not null,
  area             text not null,
  -- True for an ordinary city area, where a building number means nothing without its street.
  needs_street     boolean not null default false,
  created_at       timestamptz not null default now(),
  -- Names are also kept with no spaces, so "هايدبارك" finds "هايد بارك".
  search_text      text generated always as (public.jeera_normalize(
    name || ' ' || name_ar || ' ' || replace(name, ' ', '') || ' ' || replace(name_ar, ' ', '')
    || ' ' || area || ' ' || city || ' ' || developer_search)) stored,
  foreign key (city, area) references public.areas (city, name) on update cascade
);

create unique index projects_name_idx on public.projects ((public.jeera_normalize(name)), city);
create index projects_city_area_idx on public.projects (city, area);
create index projects_developer_idx on public.projects (developer_id);

alter table public.projects enable row level security;
create policy "projects are public to signed-in users" on public.projects
  for select to authenticated using (true);
create policy "staff manage projects" on public.projects
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
grant select on public.projects to authenticated;

create function public.sync_project_developer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.developer_search := coalesce(
    (select d.name || ' ' || d.name_ar from public.developers d where d.id = new.developer_id), '');
  return new;
end $$;
create trigger project_developer_sync before insert or update of developer_id on public.projects
  for each row execute function public.sync_project_developer();

-- Buildings belong to a project, and are found by either spelling of its name.
alter table public.buildings
  add column project_id   uuid references public.projects (id) on delete set null,
  add column place_search text not null default '';
create index buildings_project_idx on public.buildings (project_id) where project_id is not null;

alter table public.buildings drop column search_text;
alter table public.buildings add column search_text text generated always as (public.jeera_normalize(
  building_label || ' ' || place || ' ' || area || ' ' || city || ' ' || subtitle || ' ' || developer_search
  || ' ' || place_search)) stored;

create function public.sync_building_project() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.place_search := coalesce(
    (select p.name || ' ' || p.name_ar || ' ' || replace(p.name, ' ', '') || ' ' || replace(p.name_ar, ' ', '')
       from public.projects p where p.id = new.project_id), '');
  return new;
end $$;
create trigger building_project_sync before insert or update of project_id, place_search on public.buildings
  for each row execute function public.sync_building_project();

-- A renamed project or developer refreshes what was copied from it.
create function public.refresh_project_buildings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.buildings set project_id = new.id where project_id = new.id;
  return null;
end $$;
create trigger project_renamed after update of name, name_ar on public.projects
  for each row when (old.name is distinct from new.name or old.name_ar is distinct from new.name_ar)
  execute function public.refresh_project_buildings();

create or replace function public.refresh_developer_buildings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.buildings set developer_id = new.id where developer_id = new.id;
  update public.projects set developer_id = new.id where developer_id = new.id;
  return null;
end $$;

revoke execute on function public.sync_project_developer() from public, anon, authenticated;
revoke execute on function public.sync_building_project() from public, anon, authenticated;
revoke execute on function public.refresh_project_buildings() from public, anon, authenticated;

-- Opens a building inside a known project: returns the one that is there, or makes it at once.
-- Two neighbours who type the same number, in Arabic or Western digits, land on the same building.
create function public.open_building(
  p_project uuid, p_structure text, p_number text, p_street text default '', p_status text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  p        public.projects;
  v_number text := translate(regexp_replace(btrim(coalesce(p_number, '')), '\s+', ' ', 'g'), '0123456789', '٠١٢٣٤٥٦٧٨٩');
  v_street text := regexp_replace(regexp_replace(btrim(coalesce(p_street, '')), '\s+', ' ', 'g'), '^شارع ', '');
  v_label  text;
  v_place  text;
  v_id     uuid;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  select * into p from public.projects where id = p_project;
  if p.id is null then
    raise exception 'no such project' using errcode = 'P0002';
  end if;
  if p_structure not in ('عمارة', 'فيلا', 'برج')
     or v_number !~ '^[٠-٩A-Za-zء-ي][٠-٩A-Za-zء-ي /-]{0,11}$'
     or char_length(v_street) > 60
     or (p.needs_street and char_length(v_street) < 2) then
    raise exception 'bad building' using errcode = '22023';
  end if;

  v_label := p_structure || ' ' || v_number;
  v_place := case when p.needs_street then 'شارع ' || v_street || '، ' || p.name else p.name end;

  select b.id into v_id from public.buildings b
   where b.city = p.city
     and public.jeera_normalize(b.building_label) = public.jeera_normalize(v_label)
     and (public.jeera_normalize(b.place) = public.jeera_normalize(v_place)
          or (not p.needs_street and b.project_id = p.id))
   order by (b.review_status = 'approved') desc, b.members desc limit 1;

  if v_id is null then
    if not public.is_staff() and (
      select count(*) from public.buildings b
       where b.created_by = auth.uid() and b.created_at > now() - interval '1 day') >= 10 then
      raise exception 'too many buildings today' using errcode = 'P0001';
    end if;
    insert into public.buildings
      (kind, building_label, place, city, area, status, developer_id, project_id, review_status, created_by)
    values (p.kind, v_label, v_place, p.city, p.area,
      (case when p_status in ('delivered', 'under_construction') then p_status
            when p.status = 'under_construction' then 'under_construction'
            else 'delivered' end)::public.building_status,
      p.developer_id, p.id, 'approved', auth.uid())
    on conflict do nothing
    returning id into v_id;
    if v_id is null then  -- someone made it in the same moment
      select b.id into v_id from public.buildings b
       where b.city = p.city and public.jeera_normalize(b.building_label) = public.jeera_normalize(v_label)
         and public.jeera_normalize(b.place) = public.jeera_normalize(v_place) limit 1;
    end if;
  else
    -- Typed by hand earlier and still waiting for review: its project is known, so it is fine.
    update public.buildings set review_status = 'approved', project_id = p.id,
           developer_id = coalesce(developer_id, p.developer_id)
     where id = v_id and review_status = 'pending';
  end if;
  return v_id;
end $$;
revoke execute on function public.open_building(uuid, text, text, text, text) from public, anon;
grant execute on function public.open_building(uuid, text, text, text, text) to authenticated;

-- A community for the rest of a city is named after the city, not "other areas".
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
                when c.area = 'مناطق أخرى' then 'جيران ' || c.city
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
