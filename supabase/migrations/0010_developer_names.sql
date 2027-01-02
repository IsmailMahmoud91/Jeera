-- Companies go by several names ("البطل" and "Rock Developments"), and many build single
-- buildings in Beit Al Watan or Narges rather than compounds.
alter table public.developers
  add column aliases text not null default '' check (char_length(aliases) <= 300),
  add column about   text not null default '' check (char_length(about) <= 300);

update public.developers set name = 'El Batal Developments' where name = 'Rock Developments';

create or replace function public.sync_project_developer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.developer_search := coalesce((select d.name || ' ' || d.name_ar || ' ' || d.aliases
    from public.developers d where d.id = new.developer_id), '');
  return new;
end $$;

create or replace function public.sync_building_developer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  d public.developers;
begin
  if new.developer_id is null then
    new.developer_search := '';
    if tg_op = 'UPDATE' and old.developer_id is not null then
      new.subtitle := '';
    end if;
    return new;
  end if;
  select * into d from public.developers where id = new.developer_id;
  new.subtitle := case when d.name_ar <> '' then d.name_ar else d.name end;
  new.developer_search := d.name || ' ' || d.name_ar || ' ' || d.aliases;
  return new;
end $$;

drop trigger developer_renamed on public.developers;
create trigger developer_renamed after update of name, name_ar, aliases on public.developers
  for each row execute function public.refresh_developer_buildings();

-- "G Developments" is New Giza's new name, not another company.
update public.projects set developer_id = (select id from public.developers where name = 'New Giza')
  where developer_id = (select id from public.developers where name = 'G Developments')
    and exists (select 1 from public.developers where name = 'New Giza');
delete from public.developers d where d.name = 'G Developments'
  and not exists (select 1 from public.projects p where p.developer_id = d.id)
  and not exists (select 1 from public.buildings b where b.developer_id = d.id);

-- The made-up sample buildings leave the app. They are hidden, not deleted: any with a request
-- or a group stays, and one whose number turns out to be real comes back when someone opens it.
update public.buildings b set review_status = 'pending'
where b.created_by is null and b.members = 0 and b.review_status = 'approved'
  and not exists (select 1 from public.join_requests r where r.building_id = b.id)
  and not exists (select 1 from public.groups g where g.building_id = b.id);

drop function public.directory_developers();
create function public.directory_developers()
returns table (id uuid, name text, name_ar text, aliases text, about text, projects bigint, buildings bigint)
language sql stable security invoker set search_path = '' as $$
  select d.id, d.name, d.name_ar, d.aliases, d.about,
         (select count(*) from public.projects p where p.developer_id = d.id),
         (select count(*) from public.buildings b where b.developer_id = d.id)
  from public.developers d;
$$;
revoke execute on function public.directory_developers() from public, anon;
grant execute on function public.directory_developers() to authenticated;

drop function public.open_building(uuid, text, text, text, text);
-- Opens a building inside a known project: returns the one that is there, or makes it at once.
-- Two neighbours who type the same number, in Arabic or Western digits, land on the same building.
create function public.open_building(
  p_project uuid, p_structure text, p_number text, p_street text default '', p_status text default null,
  p_developer uuid default null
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
      coalesce(p.developer_id, p_developer), p.id, 'approved', auth.uid())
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
  -- A neighbour who knows who built it can fill that in, but not change it.
  if p_developer is not null and p.developer_id is null then
    update public.buildings set developer_id = p_developer where id = v_id and developer_id is null;
  end if;
  return v_id;
end $$;
revoke execute on function public.open_building(uuid, text, text, text, text, uuid) from public, anon;
grant execute on function public.open_building(uuid, text, text, text, text, uuid) to authenticated;
