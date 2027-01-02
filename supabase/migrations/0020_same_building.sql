-- One building, one row: "J 195", "j-195" and "J١٩٥" are the same number, and
-- "جاردينيا هايتس" typed without its space is the same place.
create function public.jeera_building_key(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select regexp_replace(public.jeera_normalize(t), '[[:space:]-]+', '', 'g')
$$;

create or replace function public.open_building(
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
     and public.jeera_building_key(b.building_label) = public.jeera_building_key(v_label)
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
            -- What the project says, and nothing at all when it does not say.
            when p.status in ('under_construction', 'delivered') then p.status end)::public.building_status,
      coalesce(p.developer_id, p_developer), p.id, 'approved', auth.uid())
    on conflict do nothing
    returning id into v_id;
    if v_id is null then  -- someone made it in the same moment
      select b.id into v_id from public.buildings b
       where b.city = p.city and public.jeera_building_key(b.building_label) = public.jeera_building_key(v_label)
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

create or replace function public.add_place_building(
  p_kind public.building_kind, p_name text, p_city text, p_area text, p_number text,
  p_status text default null, p_developer uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  p      public.projects;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  -- "كمبوند ميفيدا" is the Mivida we already have.
  if p_kind = 'compound' then
    v_name := btrim(regexp_replace(v_name, '^(كمبوند|كومباوند|كمباوند|compound)\s+', '', 'i'));
  end if;
  if v_name !~ '^[[:alnum:]ء-ي٠-٩ .،&''/-]{2,80}$' then
    raise exception 'bad name' using errcode = '22023';
  end if;

  select * into p from public.projects x
   where x.city = p_city and not x.needs_street
     and public.jeera_building_key(v_name) in (public.jeera_building_key(x.name), public.jeera_building_key(x.name_ar))
   limit 1;
  if p.id is null then
    if not public.is_staff() and (select count(*) from public.projects x
         where x.created_by = auth.uid() and x.created_at > now() - interval '1 day') >= 3 then
      raise exception 'too many places today' using errcode = 'P0001';
    end if;
    insert into public.projects (kind, name, name_ar, developer_id, status, city, area, created_by)
    values (p_kind, v_name, v_name, p_developer,
            case when p_status in ('delivered', 'under_construction') then p_status end, p_city, p_area, auth.uid())
    returning * into p;
  end if;
  -- A bad number undoes the new place too: it all happens in one step.
  return public.open_building(p.id, 'عمارة', p_number, '', p_status, p_developer);
end $$;
