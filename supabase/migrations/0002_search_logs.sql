-- What people search for, so we can see which buildings and areas are missing.
-- One row per finished search (the app waits until typing stops). Staff read it; nobody else can.
create table public.search_logs (
  id         bigint generated always as identity primary key,
  user_id    uuid default auth.uid() references auth.users (id) on delete set null,
  query      text not null check (char_length(query) between 2 and 80),
  city       text,
  area       text,
  results    integer not null check (results >= 0),
  created_at timestamptz not null default now()
);

create index search_logs_created_at_idx on public.search_logs (created_at desc);

alter table public.search_logs enable row level security;

create policy "people log their own searches" on public.search_logs
  for insert to authenticated with check (user_id = auth.uid());

create policy "staff read search logs" on public.search_logs
  for select to authenticated using (public.is_staff());
