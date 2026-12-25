create table public.news (
  id bigint generated always as identity primary key,
  source text not null,
  title text not null,
  link text not null unique,
  summary text,
  published_at timestamptz not null,
  fetched_at timestamptz not null default now()
);
create index on public.news (published_at desc);
alter table public.news enable row level security;
create policy "anyone can read news" on public.news for select using (true);
grant select on public.news to anon, authenticated;
grant select, insert, update on public.news to service_role;
