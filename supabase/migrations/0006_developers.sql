-- Real-estate developers, so people can search and filter by the company that built
-- (or is building) their compound. A standalone building usually has none.

create table public.developers (
  id         uuid primary key default gen_random_uuid(),
  -- As the company writes it, usually in English: "Palm Hills".
  name       text not null check (char_length(name) between 2 and 80),
  -- How people say it in Arabic: "بالم هيلز". Shown in the app when present.
  name_ar    text not null default '' check (char_length(name_ar) <= 80),
  created_at timestamptz not null default now()
);

create unique index developers_name_idx on public.developers (public.jeera_normalize(name));

alter table public.developers enable row level security;

create policy "developers are public to signed-in users" on public.developers
  for select to authenticated using (true);

create policy "staff manage developers" on public.developers
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

grant select on public.developers to authenticated;

-- A starting list: staff add rows as the real building data is imported.
insert into public.developers (name, name_ar) values
  ('Palm Hills', 'بالم هيلز'),
  ('SODIC', 'سوديك'),
  ('Emaar Misr', 'إعمار مصر'),
  ('Talaat Moustafa Group', 'طلعت مصطفى'),
  ('Mountain View', 'ماونتن ڤيو'),
  ('Hyde Park Developments', 'هايد بارك'),
  ('Orascom Development', 'أوراسكوم للتنمية'),
  ('Ora Developers', 'أورا'),
  ('Hassan Allam Properties', 'حسن علام'),
  ('Madinet Masr', 'مدينة مصر'),
  ('Tatweer Misr', 'تطوير مصر'),
  ('Al Ahly Sabbour', 'الأهلي صبور'),
  ('Misr Italia Properties', 'مصر إيطاليا'),
  ('La Vista Developments', 'لافيستا'),
  ('Marakez', 'مراكز'),
  ('City Edge Developments', 'سيتي إيدج'),
  ('LMD', 'إل إم دي'),
  ('IL Cazar Developments', 'الكازار'),
  ('Dorra Group', 'درة'),
  ('Iwan Developments', 'إيوان'),
  ('Al Marasem Development', 'المراسم'),
  ('New Giza', 'نيو جيزة'),
  ('Inertia', 'إنرشيا'),
  ('Khozam Developments', 'خزام'),
  ('The Marq', 'ذا مارك'),
  ('Amlak', 'أملاك')
on conflict do nothing;

-- Any developer already written on a building and missing from the list above.
insert into public.developers (name)
select distinct btrim(subtitle) from public.buildings
where char_length(btrim(subtitle)) >= 2
on conflict do nothing;

alter table public.buildings
  add column developer_id     uuid references public.developers (id) on delete set null,
  -- Both spellings of the developer's name, kept by the trigger below for search.
  add column developer_search text not null default '';

create index buildings_developer_idx on public.buildings (developer_id) where developer_id is not null;

-- The search text now also covers the developer in Arabic and English.
alter table public.buildings drop column search_text;
alter table public.buildings add column search_text text generated always as (
  public.jeera_normalize(
    building_label || ' ' || place || ' ' || area || ' ' || city || ' ' || subtitle || ' ' || developer_search
  )
) stored;

-- The building's visible developer line and its search words always follow developer_id.
create function public.sync_building_developer() returns trigger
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
  new.developer_search := d.name || ' ' || d.name_ar;
  return new;
end;
$$;

create trigger building_developer_sync
  before insert or update of developer_id on public.buildings
  for each row execute function public.sync_building_developer();

-- Renaming a developer refreshes every building that carries it.
create function public.refresh_developer_buildings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.buildings set developer_id = new.id where developer_id = new.id;
  return null;
end;
$$;

create trigger developer_renamed
  after update of name, name_ar on public.developers
  for each row execute function public.refresh_developer_buildings();

revoke execute on function public.sync_building_developer() from public, anon, authenticated;
revoke execute on function public.refresh_developer_buildings() from public, anon, authenticated;

-- Link the buildings that already name their developer.
update public.buildings b
set developer_id = d.id
from public.developers d
where b.developer_id is null
  and btrim(b.subtitle) <> ''
  and public.jeera_normalize(b.subtitle) in (public.jeera_normalize(d.name), public.jeera_normalize(d.name_ar));

-- Which developer a search was narrowed to, next to the city and area already logged.
alter table public.search_logs add column developer text;
