-- Run once in a fresh project, after creating the owner in Authentication.
-- Disable public sign-ups before using this table.
create table public.nocturne (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision integer not null default 0,
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array')
);
alter table public.nocturne enable row level security;
revoke all on public.nocturne from anon, authenticated;
grant select, insert on public.nocturne to authenticated;
grant update (items, revision) on public.nocturne to authenticated;
create policy own_workspace on public.nocturne for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
