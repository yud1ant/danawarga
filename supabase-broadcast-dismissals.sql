create table if not exists public.broadcast_dismissals (
  tenant_id text not null references public.komunitas(id) on delete cascade,
  broadcast_id text not null references public.broadcasts(id) on delete cascade,
  user_key text not null,
  dismissed_at timestamptz not null default now(),
  primary key (tenant_id, broadcast_id, user_key)
);

create index if not exists idx_broadcast_dismissals_user
  on public.broadcast_dismissals (tenant_id, user_key);

create index if not exists idx_broadcast_dismissals_broadcast
  on public.broadcast_dismissals (tenant_id, broadcast_id);

alter table public.broadcast_dismissals enable row level security;

drop policy if exists "broadcast_dismissals_select" on public.broadcast_dismissals;
create policy "broadcast_dismissals_select"
  on public.broadcast_dismissals
  for select
  to anon, authenticated
  using (true);

drop policy if exists "broadcast_dismissals_insert" on public.broadcast_dismissals;
create policy "broadcast_dismissals_insert"
  on public.broadcast_dismissals
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "broadcast_dismissals_update" on public.broadcast_dismissals;
create policy "broadcast_dismissals_update"
  on public.broadcast_dismissals
  for update
  to anon, authenticated
  using (true)
  with check (true);

grant select, insert, update on public.broadcast_dismissals to anon, authenticated;
