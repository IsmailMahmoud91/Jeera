-- No list of builders is ever complete, so people can add the one that built their building.
-- It is theirs at once. Everybody else sees it when a second person names the same company.
alter table public.developers
  add column review     text not null default 'approved' check (review in ('approved', 'pending')),
  add column created_by uuid default auth.uid() references auth.users (id) on delete set null;

drop policy "developers are public to signed-in users" on public.developers;
create policy "approved developers are public to signed-in users" on public.developers
  for select to authenticated using (review = 'approved' or created_by = auth.uid() or public.is_staff());

-- A name nobody has confirmed is never shown on a building.
create or replace function public.sync_building_developer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  d public.developers;
begin
  select * into d from public.developers where id = new.developer_id and review = 'approved';
  if d.id is null then
    new.developer_search := '';
    if new.developer_id is not null or (tg_op = 'UPDATE' and old.developer_id is not null) then
      new.subtitle := '';
    end if;
    return new;
  end if;
  new.subtitle := case when d.name_ar <> '' then d.name_ar else d.name end;
  new.developer_search := d.name || ' ' || d.name_ar || ' ' || d.aliases;
  return new;
end $$;

drop trigger developer_renamed on public.developers;
create trigger developer_renamed after update of name, name_ar, aliases, review on public.developers
  for each row execute function public.refresh_developer_buildings();

-- "شركة قنديل للتطوير العقاري" and "قنديل" are one company.
create function public.developer_key(t text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(public.jeera_normalize(t),
    '(شركه|للتطوير|العقاري|العقاريه|للاستثمار|والاستثمار|developments?|real estate)', ' ', 'g'), '\s+', ' ', 'g'));
$$;

create function public.suggest_developer(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_key  text := public.developer_key(v_name);
  d      public.developers;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if v_name !~ '^[[:alnum:]ء-ي٠-٩ .&''-]{2,60}$' or char_length(v_key) < 2 then
    raise exception 'bad name' using errcode = '22023';
  end if;
  select * into d from public.developers x
   where v_key in (public.developer_key(x.name), public.developer_key(x.name_ar))
   order by (x.review = 'approved') desc limit 1;
  if d.id is not null then
    if d.review = 'pending' and d.created_by is distinct from auth.uid() then
      update public.developers set review = 'approved' where id = d.id;
    end if;
    return d.id;
  end if;
  if (select count(*) from public.developers x
       where x.created_by = auth.uid() and x.created_at > now() - interval '1 day') >= 5 then
    raise exception 'too many today' using errcode = 'P0001';
  end if;
  insert into public.developers (name, name_ar, review, created_by)
  values (v_name, v_name, 'pending', auth.uid()) returning id into d.id;
  return d.id;
end $$;
revoke execute on function public.suggest_developer(text) from public, anon;
grant execute on function public.suggest_developer(text) to authenticated;
