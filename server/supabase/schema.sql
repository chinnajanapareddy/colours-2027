-- ==============================================================================
-- COLOURS 2027 — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- ==============================================================================

create extension if not exists "pgcrypto";

-- Helper: updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $set_updated_at$
begin
  new.updated_at = now();
  return new;
end;
$set_updated_at$;

-- ------------------------------------------------------------------------------
-- 1. Profiles & Role-Based Access Control
-- ------------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  mobile text,
  role text not null default 'user' check (role in ('user', 'vendor', 'admin')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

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
    when new.raw_user_meta_data->>'role' in ('user', 'vendor') then new.raw_user_meta_data->>'role'
    else 'user'
  end;

  insert into public.profiles (id, email, full_name, mobile, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.raw_user_meta_data->>'mobile',
    assigned_role
  )
  on conflict (id) do nothing;

  return new;
end;
$handle_new_user$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $current_user_role$
  select role from public.profiles where id = auth.uid();
$current_user_role$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $is_admin$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$is_admin$;

-- ------------------------------------------------------------------------------
-- 2. Festival Config & Events Schedule
-- ------------------------------------------------------------------------------
create table if not exists public.festival_config (
  id text primary key default 'colours-2027',
  name text not null,
  institution text not null,
  event text not null,
  dates text not null,
  start_date date not null,
  end_date date not null,
  venue text not null,
  center_lat double precision,
  center_lng double precision,
  map_zoom int not null default 17,
  data_verified boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'general',
  venue text not null default 'Main Stage',
  day_iso date not null,
  start_time text not null,
  end_time text not null,
  featured boolean not null default false,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at
  before update on public.events
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. Categories, Ground Map, Slots, Stalls, Menu Items, Offers
-- ------------------------------------------------------------------------------
create table if not exists public.categories (
  id text primary key,
  name text not null,
  short text not null,
  image text not null,
  blurb text not null default '',
  sort_order int not null default 0
);

create table if not exists public.ground_map (
  id text primary key default 'main',
  width int not null default 1200,
  height int not null default 720,
  boundary jsonb not null,
  entrance jsonb not null,
  open_area jsonb not null,
  nodes jsonb not null default '[]'::jsonb,
  edges jsonb not null default '[]'::jsonb,
  verified boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.stalls (
  id text primary key,
  slot_id text,
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  vendor text not null,
  tagline text not null default '',
  description text not null default '',
  category_ids text[] not null default '{}',
  image text not null default '/img/biryani.jpg',
  logo_url text,
  banner_url text,
  accent text not null default '#F97316',
  featured boolean not null default false,
  popular boolean not null default false,
  verified boolean not null default false,
  status text not null default 'active' check (status in ('active', 'pending', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_stalls_updated_at on public.stalls;
create trigger trg_stalls_updated_at
  before update on public.stalls
  for each row execute function public.set_updated_at();

create table if not exists public.map_slots (
  id text primary key,
  number text not null unique,
  x int not null,
  y int not null,
  width int not null,
  height int not null,
  lat double precision,
  lng double precision,
  side text not null check (side in ('top', 'right', 'bottom', 'left')),
  availability text not null default 'available' check (availability in ('available', 'occupied', 'reserved')),
  stall_id text references public.stalls(id) on delete set null
);

create table if not exists public.facilities (
  id text primary key,
  name text not null,
  type text not null check (type in ('entrance', 'stage', 'water', 'first_aid', 'restroom', 'parking', 'help_desk', 'seating')),
  description text not null default '',
  x int,
  y int,
  lat double precision,
  lng double precision,
  status text not null default 'active' check (status in ('active', 'closed'))
);

create table if not exists public.menu_items (
  id text primary key,
  stall_id text not null references public.stalls(id) on delete cascade,
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  diet text not null check (diet in ('veg', 'nonveg')),
  section text not null default 'Mains',
  description text not null default '',
  available boolean not null default true,
  popular boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_menu_items_updated_at on public.menu_items;
create trigger trg_menu_items_updated_at
  before update on public.menu_items
  for each row execute function public.set_updated_at();

create table if not exists public.offers (
  id text primary key,
  stall_id text not null references public.stalls(id) on delete cascade,
  title text not null,
  type text not null default 'Combo',
  description text not null default '',
  original_price numeric(10,2) not null check (original_price >= 0),
  offer_price numeric(10,2) not null check (offer_price >= 0),
  valid_from date not null,
  valid_to date not null,
  image text not null default '/img/biryani.jpg',
  approval_status text not null default 'approved' check (approval_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_offers_updated_at on public.offers;
create trigger trg_offers_updated_at
  before update on public.offers
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. Vendor Registration & Approval Workflow
-- ------------------------------------------------------------------------------
create table if not exists public.vendor_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  owner_name text not null,
  mobile text not null,
  email text not null,
  stall_name text not null,
  category_id text not null references public.categories(id),
  description text not null,
  requested_slot_number text,
  assigned_slot_id text references public.map_slots(id) on delete set null,
  stall_id text references public.stalls(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewer_notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_vendor_apps_updated_at on public.vendor_applications;
create trigger trg_vendor_apps_updated_at
  before update on public.vendor_applications
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 5. User Favourites & Saved Itineraries
-- ------------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  diet text not null default 'any' check (diet in ('any', 'veg', 'nonveg')),
  default_budget numeric(10,2),
  favourite_categories text[] not null default '{}',
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

create table if not exists public.user_favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  stall_id text references public.stalls(id) on delete cascade,
  menu_item_id text references public.menu_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint chk_fav_target check (stall_id is not null or menu_item_id is not null)
);

create unique index if not exists uq_user_fav_stall
  on public.user_favourites(user_id, stall_id) where stall_id is not null;
create unique index if not exists uq_user_fav_dish
  on public.user_favourites(user_id, menu_item_id) where menu_item_id is not null;

create table if not exists public.saved_itineraries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'My COLOURS 2027 Plan',
  date date not null,
  arrive text not null,
  depart text not null,
  budget_per_person numeric(10,2),
  group_size int not null default 1,
  items jsonb not null default '[]'::jsonb,
  source text not null default 'agent' check (source in ('agent', 'draft', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_saved_itineraries_updated_at on public.saved_itineraries;
create trigger trg_saved_itineraries_updated_at
  before update on public.saved_itineraries
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 6. AI Conversation History & Provider Usage Telemetry
-- ------------------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  agent_id text not null check (agent_id in ('chat', 'recommend', 'map', 'dayplan')),
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_ai_conversations_updated_at on public.ai_conversations;
create trigger trg_ai_conversations_updated_at
  before update on public.ai_conversations
  for each row execute function public.set_updated_at();

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  stall_ids text[] not null default '{}',
  dish_ids text[] not null default '{}',
  provider_id text,
  model text,
  latency_ms int,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_provider_usage (
  id uuid primary key default gen_random_uuid(),
  provider_id text not null,
  model text not null,
  capability text not null,
  status text not null check (status in ('success', 'error', 'rate_limited')),
  latency_ms int not null default 0,
  tokens_in int not null default 0,
  tokens_out int not null default 0,
  error_message text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 7. Row Level Security (RLS) Policies
-- ------------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.festival_config enable row level security;
alter table public.events enable row level security;
alter table public.categories enable row level security;
alter table public.ground_map enable row level security;
alter table public.map_slots enable row level security;
alter table public.facilities enable row level security;
alter table public.stalls enable row level security;
alter table public.menu_items enable row level security;
alter table public.offers enable row level security;
alter table public.vendor_applications enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_favourites enable row level security;
alter table public.saved_itineraries enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_provider_usage enable row level security;

-- Profiles
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles_update_own" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles_admin_all" on public.profiles
  for all using (public.is_admin());

-- Public read-only festival tables (admin can write)
create policy "festival_public_read" on public.festival_config for select using (true);
create policy "festival_admin_write" on public.festival_config for all using (public.is_admin());

create policy "events_public_read" on public.events for select using (true);
create policy "events_admin_write" on public.events for all using (public.is_admin());

create policy "categories_public_read" on public.categories for select using (true);
create policy "categories_admin_write" on public.categories for all using (public.is_admin());

create policy "ground_map_public_read" on public.ground_map for select using (true);
create policy "ground_map_admin_write" on public.ground_map for all using (public.is_admin());

create policy "map_slots_public_read" on public.map_slots for select using (true);
create policy "map_slots_admin_write" on public.map_slots for all using (public.is_admin());

create policy "facilities_public_read" on public.facilities for select using (true);
create policy "facilities_admin_write" on public.facilities for all using (public.is_admin());

-- Stalls: public reads active, vendors manage own, admins manage all
create policy "stalls_public_read" on public.stalls
  for select using (status = 'active' or owner_id = auth.uid() or public.is_admin());
create policy "stalls_vendor_update" on public.stalls
  for update using (owner_id = auth.uid() or public.is_admin());
create policy "stalls_admin_all" on public.stalls
  for all using (public.is_admin());

-- Menu items: public reads, vendor owns stall, admin all
create policy "menu_public_read" on public.menu_items for select using (true);
create policy "menu_vendor_manage" on public.menu_items
  for all using (
    exists (select 1 from public.stalls s where s.id = stall_id and s.owner_id = auth.uid())
    or public.is_admin()
  );

-- Offers: public reads approved, vendor manages own stall offers, admin all
create policy "offers_public_or_owner_read" on public.offers
  for select using (
    approval_status = 'approved'
    or exists (select 1 from public.stalls s where s.id = stall_id and s.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "offers_vendor_insert" on public.offers
  for insert with check (
    exists (select 1 from public.stalls s where s.id = stall_id and s.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "offers_vendor_update" on public.offers
  for update using (
    exists (select 1 from public.stalls s where s.id = stall_id and s.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "offers_admin_all" on public.offers for all using (public.is_admin());

-- Vendor applications: applicant sees own, anyone authenticated/public can insert via server, admin sees/updates all
create policy "vendor_apps_own_read" on public.vendor_applications
  for select using (user_id = auth.uid() or public.is_admin());
create policy "vendor_apps_insert_own" on public.vendor_applications
  for insert with check (user_id is null or user_id = auth.uid());
create policy "vendor_apps_admin_all" on public.vendor_applications
  for all using (public.is_admin());

-- User preferences, favourites & saved itineraries
create policy "preferences_own_all" on public.user_preferences
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "favourites_own_all" on public.user_favourites
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "itineraries_own_all" on public.saved_itineraries
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- AI Conversations & Messages
create policy "ai_conv_own_all" on public.ai_conversations
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or user_id is null);

create policy "ai_msg_own_all" on public.ai_messages
  for all using (
    exists (select 1 from public.ai_conversations c where c.id = conversation_id and (c.user_id = auth.uid() or public.is_admin()))
  );

-- AI Provider Usage: admin only
create policy "ai_usage_admin_only" on public.ai_provider_usage
  for all using (public.is_admin());

-- ------------------------------------------------------------------------------
-- 8. Role Grants (RLS still enforces row-level ownership & visibility)
-- ------------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant select on
  public.festival_config,
  public.events,
  public.categories,
  public.ground_map,
  public.map_slots,
  public.facilities,
  public.stalls,
  public.menu_items,
  public.offers
to anon, authenticated;

grant insert on public.vendor_applications to anon;

grant select, insert, update, delete on
  public.profiles,
  public.stalls,
  public.menu_items,
  public.offers,
  public.vendor_applications,
  public.user_preferences,
  public.user_favourites,
  public.saved_itineraries,
  public.ai_conversations,
  public.ai_messages
to authenticated;
