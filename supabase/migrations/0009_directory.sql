-- Counts behind the home screen's directory: every area, and every developer.
-- Both run with the caller's own rights, so a building waiting for review is not counted for others.
create function public.directory_areas()
returns table (city text, area text, compounds bigint, districts bigint, buildings bigint)
language sql stable security invoker set search_path = '' as $$
  select a.city, a.name,
         (select count(*) from public.projects p where p.city = a.city and p.area = a.name and p.kind = 'compound'),
         (select count(*) from public.projects p where p.city = a.city and p.area = a.name and p.kind = 'standalone'),
         (select count(*) from public.buildings b where b.city = a.city and b.area = a.name)
  from public.areas a;
$$;

create function public.directory_developers()
returns table (id uuid, name text, name_ar text, projects bigint, buildings bigint)
language sql stable security invoker set search_path = '' as $$
  select d.id, d.name, d.name_ar,
         (select count(*) from public.projects p where p.developer_id = d.id),
         (select count(*) from public.buildings b where b.developer_id = d.id)
  from public.developers d;
$$;

revoke execute on function public.directory_areas() from public, anon;
revoke execute on function public.directory_developers() from public, anon;
grant execute on function public.directory_areas() to authenticated;
grant execute on function public.directory_developers() to authenticated;
