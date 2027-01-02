-- A resident whose compound is not in our list adds it, and neighbours find it at once.
-- Waiting for a review nobody does left people alone in their own building.
alter table public.projects add column created_by uuid references auth.users (id) on delete set null;

-- A published building whose delivery the source does not state says nothing, rather than a guess.
alter table public.buildings alter column status drop not null;

create or replace function public.sync_project_developer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.developer_search := coalesce((select d.name || ' ' || d.name_ar || ' ' || d.aliases
    from public.developers d where d.id = new.developer_id and d.review = 'approved'), '');
  return new;
end $$;

create function public.add_place_building(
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
     and public.jeera_normalize(v_name) in (public.jeera_normalize(x.name), public.jeera_normalize(x.name_ar))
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
revoke execute on function public.add_place_building(public.building_kind, text, text, text, text, text, uuid) from public, anon;
grant execute on function public.add_place_building(public.building_kind, text, text, text, text, text, uuid) to authenticated;

-- J229 was listed without its district. Same building, corrected in place: nothing is deleted.
update public.buildings b set place = 'الحي الثاني - بيت الوطن',
  project_id = (select p.id from public.projects p where p.city = b.city and p.name = 'الحي الثاني - بيت الوطن')
where b.created_by is null and b.place = 'بيت الوطن' and b.building_label = 'عمارة J٢٢٩'
  and not exists (select 1 from public.buildings o where o.place = 'الحي الثاني - بيت الوطن' and o.building_label = b.building_label and o.city = b.city);
