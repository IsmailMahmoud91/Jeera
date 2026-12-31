-- Jeera: initial schema, row level security, and the two server-side actions.
--
-- Rules this file enforces in the database (not only in the app):
--   * A group belongs to exactly one building.
--   * A WhatsApp invite link is readable only by the group admin, Jeera staff,
--     and members whose request was approved (through get_invite_link()).
--   * Nobody can approve their own request: decisions go through decide_request().
--   * A proof image is readable only by its uploader, the building's admin, and staff.

-- ---------------------------------------------------------------- types

-- How the building is organised. Where it is (e.g. بيت الوطن) is the area, not the kind.
create type public.building_kind   as enum ('compound', 'standalone');
create type public.building_status as enum ('under_construction', 'delivered');
create type public.review_status   as enum ('pending', 'approved', 'rejected');
create type public.request_mode    as enum ('join', 'create');
create type public.request_status  as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------- search helper

-- Same folding the app applies to the query: lower case, unify alef/ta-marbuta/ya,
-- and turn Arabic-Indic digits into 0-9, so "عماره 142" finds "عمارة ١٤٢".
create function public.jeera_normalize(t text) returns text
language sql immutable parallel safe as $$
  select btrim(translate(lower(coalesce(t, '')), 'أإآةى٠١٢٣٤٥٦٧٨٩', 'اااهي0123456789'))
$$;

-- ---------------------------------------------------------------- profiles

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  phone      text,
  -- Jeera team members. Set by hand in the dashboard; no client can change it.
  is_staff   boolean not null default false,
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.is_staff from public.profiles p where p.id = auth.uid()), false)
$$;

-- ---------------------------------------------------------------- cities and areas

-- An area lives inside a city, and the same name can exist in several cities
-- (بيت الوطن is in القاهرة الجديدة, الشيخ زايد and ٦ أكتوبر). A starting list:
-- staff add rows here as the real building data is imported.
-- Keep in sync with CITY_AREAS in src/data/types.ts.
create table public.areas (
  city text not null check (city in ('القاهرة الجديدة', 'الشيخ زايد', '٦ أكتوبر', 'القاهرة')),
  name text not null check (char_length(name) between 1 and 60),
  primary key (city, name)
);

insert into public.areas (city, name) values
  ('القاهرة الجديدة', 'بيت الوطن'), ('القاهرة الجديدة', 'التجمع الأول'), ('القاهرة الجديدة', 'التجمع الخامس'),
  ('القاهرة الجديدة', 'التجمع السادس'), ('القاهرة الجديدة', 'مناطق أخرى'),
  ('الشيخ زايد', 'بيت الوطن'), ('الشيخ زايد', 'زايد الجديدة'), ('الشيخ زايد', 'أحياء الشيخ زايد'), ('الشيخ زايد', 'مناطق أخرى'),
  ('٦ أكتوبر', 'بيت الوطن'), ('٦ أكتوبر', 'طريق الواحات'), ('٦ أكتوبر', 'حدائق أكتوبر'), ('٦ أكتوبر', 'أكتوبر الجديدة'), ('٦ أكتوبر', 'مناطق أخرى'),
  ('القاهرة', 'مدينة المستقبل'), ('القاهرة', 'الشروق'), ('القاهرة', 'هليوبوليس الجديدة'), ('القاهرة', 'مصر الجديدة'), ('القاهرة', 'مناطق أخرى');

-- ---------------------------------------------------------------- buildings

create table public.buildings (
  id             uuid primary key default gen_random_uuid(),
  kind           public.building_kind not null,
  building_label text not null check (char_length(building_label) between 1 and 60),
  place          text not null check (char_length(place) between 1 and 120),
  subtitle       text not null default '' check (char_length(subtitle) <= 160),
  city           text not null,
  area           text not null,
  status         public.building_status not null,
  delivery       text check (char_length(delivery) <= 40),
  -- Verified members of the building's group. 0 means there is no group yet.
  members        integer not null default 0 check (members >= 0),
  review_status  public.review_status not null default 'pending',
  created_by     uuid references auth.users (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  search_text    text generated always as (
    public.jeera_normalize(building_label || ' ' || place || ' ' || area || ' ' || city || ' ' || subtitle)
  ) stored,
  foreign key (city, area) references public.areas (city, name) on update cascade
);

create index buildings_city_area_kind_idx on public.buildings (city, area, kind);
create unique index buildings_unique_place_idx
  on public.buildings (public.jeera_normalize(place), public.jeera_normalize(building_label), city, area);

-- ---------------------------------------------------------------- groups

create table public.groups (
  building_id uuid primary key references public.buildings (id) on delete cascade,
  admin_id    uuid not null references auth.users (id) on delete restrict,
  invite_link text not null check (invite_link ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,}$'),
  created_at  timestamptz not null default now()
);

create index groups_admin_idx on public.groups (admin_id);

create function public.building_has_group(p_building uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.groups g where g.building_id = p_building)
$$;

create function public.is_group_admin(p_building uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.groups g where g.building_id = p_building and g.admin_id = auth.uid()
  )
$$;

-- ---------------------------------------------------------------- join requests

create table public.join_requests (
  id            uuid primary key default gen_random_uuid(),
  building_id   uuid not null references public.buildings (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade default auth.uid(),
  mode          public.request_mode not null,
  unit_type     text not null check (unit_type in ('شقة', 'دوبلكس', 'فيلا', 'روف', 'استوديو', 'بنتهاوس', 'تاون هاوس', 'محل', 'مكتب أو عيادة')),
  unit          text not null check (char_length(btrim(unit)) between 1 and 80),
  role          text not null check (role in ('مالك', 'مشتري بالتقسيط', 'مستأجر', 'مؤجّر', 'شريك', 'وكيل')),
  -- Object name inside the private "proofs" bucket: "<user id>/<file>".
  proof_path    text not null,
  -- Only for mode = 'create': the WhatsApp invite the future admin pasted.
  invite_link   text check (invite_link ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,}$'),
  status        public.request_status not null default 'pending',
  reject_reason text check (char_length(reject_reason) <= 300),
  created_at    timestamptz not null default now(),
  decided_at    timestamptz,
  decided_by    uuid references auth.users (id) on delete set null,
  constraint create_needs_link check ((mode = 'create') = (invite_link is not null))
);

create index join_requests_building_idx on public.join_requests (building_id, status);
create index join_requests_user_idx on public.join_requests (user_id, created_at desc);
-- One live request per person per building. A rejected one can be sent again.
create unique index join_requests_one_live_idx
  on public.join_requests (user_id, building_id) where status in ('pending', 'approved');

-- ---------------------------------------------------------------- row level security

alter table public.areas         enable row level security;
alter table public.profiles      enable row level security;
alter table public.buildings     enable row level security;
alter table public.groups        enable row level security;
alter table public.join_requests enable row level security;

create policy "areas are public to signed-in users" on public.areas
  for select to authenticated using (true);

create policy "staff manage areas" on public.areas
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "own profile" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());

create policy "approved buildings are visible" on public.buildings
  for select to authenticated
  using (review_status = 'approved' or created_by = auth.uid() or public.is_staff());

create policy "users add buildings for review" on public.buildings
  for insert to authenticated
  with check (created_by = auth.uid() and review_status = 'pending' and members = 0);

create policy "staff manage buildings" on public.buildings
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "admin and staff see the group" on public.groups
  for select to authenticated using (admin_id = auth.uid() or public.is_staff());

-- Lets an admin replace a leaked invite link. Ownership itself cannot be moved here.
create policy "admin rotates the invite link" on public.groups
  for update to authenticated
  using (admin_id = auth.uid()) with check (admin_id = auth.uid());

create policy "see own, admin sees joins, staff sees all" on public.join_requests
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_staff()
    or (mode = 'join' and public.is_group_admin(building_id))
  );

create policy "send a pending request" on public.join_requests
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and decided_at is null and decided_by is null and reject_reason is null
    and proof_path like auth.uid()::text || '/%'
    and (
      (mode = 'join' and public.building_has_group(building_id))
      or (mode = 'create' and not public.building_has_group(building_id))
    )
  );

create policy "cancel own pending request" on public.join_requests
  for delete to authenticated using (user_id = auth.uid() and status = 'pending');

-- There is deliberately no UPDATE policy on join_requests: see decide_request().

-- ---------------------------------------------------------------- actions

-- Approve or reject a pending request.
--   join   requests: decided by the building's group admin (or staff).
--   create requests: decided by Jeera staff only; approving creates the group.
create function public.decide_request(p_request uuid, p_approve boolean, p_reason text default null)
returns public.join_requests
language plpgsql security definer set search_path = public as $$
declare
  r public.join_requests;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  select * into r from public.join_requests where id = p_request for update;
  if not found then
    raise exception 'request not found' using errcode = 'P0002';
  end if;
  if r.status <> 'pending' then
    raise exception 'request already decided' using errcode = 'P0001';
  end if;
  if r.user_id = auth.uid() and not public.is_staff() then
    raise exception 'cannot decide your own request' using errcode = '42501';
  end if;

  if r.mode = 'join' then
    if not (public.is_group_admin(r.building_id) or public.is_staff()) then
      raise exception 'only the group admin can decide this request' using errcode = '42501';
    end if;
  elsif not public.is_staff() then
    raise exception 'only Jeera staff can approve a new group' using errcode = '42501';
  end if;

  if p_approve then
    if r.mode = 'create' then
      -- Lock the building row so two approvals cannot create two groups.
      perform 1 from public.buildings where id = r.building_id for update;
      if public.building_has_group(r.building_id) then
        raise exception 'this building already has a group' using errcode = 'P0001';
      end if;
      insert into public.groups (building_id, admin_id, invite_link)
      values (r.building_id, r.user_id, r.invite_link);
      update public.buildings
        set members = 1, review_status = 'approved' where id = r.building_id;
      -- Anyone else who tried to start the same group is told to join instead.
      update public.join_requests
        set status = 'rejected', decided_at = now(), decided_by = auth.uid(),
            reject_reason = 'اتعملت مجموعة للعمارة دي خلاص. ابعت طلب انضمام.'
        where building_id = r.building_id and mode = 'create'
          and status = 'pending' and id <> r.id;
    else
      update public.buildings set members = members + 1 where id = r.building_id;
    end if;
  end if;

  update public.join_requests
    set status = case when p_approve then 'approved' else 'rejected' end::public.request_status,
        reject_reason = case when p_approve then null
                             else coalesce(nullif(btrim(p_reason), ''), 'الإثبات مش واضح. ابعت صورة أوضح.') end,
        decided_at = now(),
        decided_by = auth.uid()
    where id = r.id
    returning * into r;

  return r;
end $$;

-- The WhatsApp invite, only for the owner of an approved request.
create function public.get_invite_link(p_request uuid) returns text
language sql stable security definer set search_path = public as $$
  select g.invite_link
  from public.join_requests r
  join public.groups g on g.building_id = r.building_id
  where r.id = p_request and r.user_id = auth.uid() and r.status = 'approved'
$$;

revoke execute on function public.decide_request(uuid, boolean, text) from public, anon;
revoke execute on function public.get_invite_link(uuid) from public, anon;
grant execute on function public.decide_request(uuid, boolean, text) to authenticated;
grant execute on function public.get_invite_link(uuid) to authenticated;

-- ---------------------------------------------------------------- proof images

insert into storage.buckets (id, name, public) values ('proofs', 'proofs', false)
on conflict (id) do nothing;

create policy "upload own proof" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "read proof: owner, building admin, staff" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'proofs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_staff()
      or exists (
        select 1 from public.join_requests r
        where r.proof_path = name and r.mode = 'join' and public.is_group_admin(r.building_id)
      )
    )
  );

-- Proofs are removed after review. The reviewer may delete; so may the uploader.
create policy "delete proof: owner, building admin, staff" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'proofs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_staff()
      or exists (
        select 1 from public.join_requests r
        where r.proof_path = name and r.mode = 'join' and public.is_group_admin(r.building_id)
      )
    )
  );
