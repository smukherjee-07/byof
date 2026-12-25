create table public.listings (
  id bigint generated always as identity primary key,
  type text not null check (type in ('job', 'internship')),
  company text not null,
  title text not null,
  location text,
  link text not null unique,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index on public.listings (company, last_seen desc);
create index on public.listings (first_seen desc);
alter table public.listings enable row level security;
create policy "anyone can read listings" on public.listings for select using (true);
grant select on public.listings to anon, authenticated;
grant select, insert, update on public.listings to service_role;
