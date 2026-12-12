-- Provision the sole workspace from the dashboard with the verified owner's UID.
-- insert into public.nocturne (owner) values ('<owner-uuid>');
create table public.nocturne (
  owner uuid primary key references auth.users(id) on delete restrict,
  revision integer not null default 0 check (revision >= 0),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array')
);
create unique index one_owlpad_workspace on public.nocturne ((true));
alter table public.nocturne enable row level security;
revoke all on public.nocturne from public, anon, authenticated;
grant select on public.nocturne to authenticated;
grant update (items, revision) on public.nocturne to authenticated;
create policy owner_read on public.nocturne for select to authenticated
  using (owner = (select auth.uid()));
create policy owner_edit on public.nocturne for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
