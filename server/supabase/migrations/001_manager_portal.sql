-- ==============================================================================
-- Safe Additive Migration: COLOURS 2027 Manager Portal & Admin Stall Assignment
-- Roles allowed: 'user' (public visitors), 'manager', 'admin' ONLY.
-- Non-destructive: preserves all existing festival tables and records.
-- ==============================================================================

-- 1. Restrict profiles.role strictly to ('user', 'manager', 'admin')
--    and add status ('active' | 'suspended') for Admin manager activation/suspension.
update public.profiles
set role = 'user'
where role not in ('user', 'manager', 'admin');

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('user', 'manager', 'admin'));

alter table public.profiles
  add column if not exists status text not null default 'active';

alter table public.profiles
  drop constraint if exists profiles_status_check;

alter table public.profiles
  add constraint profiles_status_check
  check (status in ('active', 'suspended'));

-- 2. Manager <-> Stall assignment table (maximum 10 stalls per manager)
create table if not exists public.stall_managers (
  manager_id uuid not null references public.profiles(id) on delete cascade,
  stall_id text not null references public.stalls(id) on delete cascade,
  assigned_by uuid references public.profiles(id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (manager_id, stall_id)
);

create index if not exists idx_stall_managers_manager_id on public.stall_managers(manager_id);
create index if not exists idx_stall_managers_stall_id on public.stall_managers(stall_id);

alter table public.stall_managers enable row level security;

-- 3. Enforce maximum 10 assigned stalls per manager
create or replace function public.enforce_max_10_stalls_per_manager()
returns trigger
language plpgsql
as $enforce_max_10$
declare
  assigned_count int;
begin
  select count(*) into assigned_count
  from public.stall_managers
  where manager_id = new.manager_id
    and stall_id <> new.stall_id;

  if assigned_count >= 10 then
    raise exception 'A manager cannot be assigned more than 10 stalls.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$enforce_max_10$;

drop trigger if exists trg_enforce_max_10_stalls on public.stall_managers;
create trigger trg_enforce_max_10_stalls
  before insert or update on public.stall_managers
  for each row execute function public.enforce_max_10_stalls_per_manager();

-- 4. Helper function: verifies active manager/admin assignment for a stall
create or replace function public.is_stall_manager(target_stall_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $is_stall_manager$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'manager'
      and p.status = 'active'
      and (
        exists (
          select 1 from public.stall_managers sm
          where sm.stall_id = target_stall_id and sm.manager_id = p.id
        )
        or exists (
          select 1 from public.stalls s
          where s.id = target_stall_id and s.owner_id = p.id
        )
      )
  );
$is_stall_manager$;

-- 5. Update handle_new_user(): only 'user', 'manager', 'admin' (no 'vendor')
--    'manager' and 'admin' can only be set via server-controlled raw_app_meta_data.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $handle_new_user$
declare
  assigned_role text;
begin
  assigned_role := case
    when new.raw_app_meta_data->>'role' = 'admin' then 'admin'
    when new.raw_app_meta_data->>'role' = 'manager' then 'manager'
    else 'user'
  end;

  insert into public.profiles (id, email, full_name, mobile, role, status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.raw_user_meta_data->>'mobile',
    assigned_role,
    'active'
  )
  on conflict (id) do nothing;

  return new;
end;
$handle_new_user$;

-- 6. Replace old vendor-named policies with manager-scoped policies
drop policy if exists "stalls_vendor_update" on public.stalls;
drop policy if exists "stalls_manager_update" on public.stalls;
create policy "stalls_manager_update" on public.stalls
  for update using (public.is_stall_manager(id) or public.is_admin());

drop policy if exists "menu_vendor_manage" on public.menu_items;
drop policy if exists "menu_manager_manage" on public.menu_items;
create policy "menu_manager_manage" on public.menu_items
  for all using (public.is_stall_manager(stall_id) or public.is_admin());

drop policy if exists "offers_vendor_insert" on public.offers;
drop policy if exists "offers_manager_insert" on public.offers;
create policy "offers_manager_insert" on public.offers
  for insert with check (public.is_stall_manager(stall_id) or public.is_admin());

drop policy if exists "offers_vendor_update" on public.offers;
drop policy if exists "offers_manager_update" on public.offers;
create policy "offers_manager_update" on public.offers
  for update using (public.is_stall_manager(stall_id) or public.is_admin());

drop policy if exists "stall_managers_read_own_or_admin" on public.stall_managers;
create policy "stall_managers_read_own_or_admin" on public.stall_managers
  for select using (manager_id = auth.uid() or public.is_admin());

drop policy if exists "stall_managers_admin_all" on public.stall_managers;
create policy "stall_managers_admin_all" on public.stall_managers
  for all using (public.is_admin());

-- 7. Role grants
grant select on public.stall_managers to authenticated;
grant all on public.stall_managers to service_role;
