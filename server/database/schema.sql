CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  password_hash text NOT NULL,
  email_confirmed_at timestamptz,
  phone text,
  phone_confirmed_at timestamptz,
  totp_secret text,
  totp_enabled boolean NOT NULL DEFAULT false,
  firebase_uid text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS app_users_email_lower_uq ON app_users (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS app_users_firebase_uid_uq ON app_users (firebase_uid) WHERE firebase_uid IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS app_users_phone_digits_uq ON app_users (right(regexp_replace(phone, '\D', '', 'g'), 10)) WHERE phone IS NOT NULL AND length(regexp_replace(phone, '\D', '', 'g')) >= 10;
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  mobile text,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'manager', 'admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS profiles_role_idx ON profiles(role);

CREATE TABLE IF NOT EXISTS refresh_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  admin_totp_verified boolean NOT NULL DEFAULT false,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS refresh_sessions_user_idx ON refresh_sessions(user_id);

CREATE TABLE IF NOT EXISTS festival_config (
  id text PRIMARY KEY DEFAULT 'colours-2027',
  name text NOT NULL,
  institution text NOT NULL,
  event text NOT NULL,
  dates text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  venue text NOT NULL,
  expected_participation text,
  center_lat double precision,
  center_lng double precision,
  map_zoom int NOT NULL DEFAULT 17,
  data_verified boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'general',
  section text NOT NULL DEFAULT 'general',
  sub_group text,
  participation_type text,
  eligibility text,
  fee_info text,
  timing_confirmed boolean NOT NULL DEFAULT false,
  venue text NOT NULL DEFAULT 'Main Stage',
  day_iso date NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  featured boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS categories (
  id text PRIMARY KEY,
  name text NOT NULL,
  short text NOT NULL,
  image text NOT NULL DEFAULT '',
  blurb text NOT NULL DEFAULT '',
  sort_order int NOT NULL DEFAULT 0,
  section text NOT NULL DEFAULT 'food',
  official_number int,
  is_selectable boolean NOT NULL DEFAULT true,
  is_prohibited boolean NOT NULL DEFAULT false,
  is_official boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS ground_map (
  id text PRIMARY KEY DEFAULT 'main',
  width int NOT NULL DEFAULT 1200,
  height int NOT NULL DEFAULT 720,
  boundary jsonb NOT NULL DEFAULT '{}'::jsonb,
  entrance jsonb NOT NULL DEFAULT '{}'::jsonb,
  open_area jsonb NOT NULL DEFAULT '{}'::jsonb,
  nodes jsonb NOT NULL DEFAULT '[]'::jsonb,
  edges jsonb NOT NULL DEFAULT '[]'::jsonb,
  verified boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS stalls (
  id text PRIMARY KEY,
  slot_id text,
  owner_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  stall_number text,
  name text NOT NULL,
  vendor text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  category_ids text[] NOT NULL DEFAULT '{}',
  main_category text NOT NULL DEFAULT 'food',
  subcategory_id text,
  allocation_status text NOT NULL DEFAULT 'confirmed',
  image text NOT NULL DEFAULT '/img/biryani.jpg',
  logo_url text,
  banner_url text,
  accent text NOT NULL DEFAULT '#F97316',
  featured boolean NOT NULL DEFAULT false,
  popular boolean NOT NULL DEFAULT false,
  verified boolean NOT NULL DEFAULT false,
  coordinates_verified boolean NOT NULL DEFAULT false,
  game_name text,
  game_rules text,
  game_duration text,
  game_price numeric(10,2),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS map_slots (
  id text PRIMARY KEY,
  number text NOT NULL UNIQUE,
  x int NOT NULL,
  y int NOT NULL,
  width int NOT NULL DEFAULT 54,
  height int NOT NULL DEFAULT 46,
  lat double precision,
  lng double precision,
  side text NOT NULL,
  zone text,
  coordinates_verified boolean NOT NULL DEFAULT false,
  availability text NOT NULL DEFAULT 'available',
  stall_id text REFERENCES stalls(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS facilities (
  id text PRIMARY KEY,
  name text NOT NULL,
  type text NOT NULL,
  description text NOT NULL DEFAULT '',
  x int,
  y int,
  lat double precision,
  lng double precision,
  status text NOT NULL DEFAULT 'active'
);
CREATE TABLE IF NOT EXISTS menu_items (
  id text PRIMARY KEY,
  stall_id text NOT NULL REFERENCES stalls(id) ON DELETE CASCADE,
  name text NOT NULL,
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  diet text NOT NULL CHECK (diet IN ('veg', 'nonveg', 'egg')),
  section text NOT NULL DEFAULT 'Mains',
  category_id text,
  description text NOT NULL DEFAULT '',
  image text,
  available boolean NOT NULL DEFAULT true,
  popular boolean NOT NULL DEFAULT false,
  featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS offers (
  id text PRIMARY KEY,
  stall_id text NOT NULL REFERENCES stalls(id) ON DELETE CASCADE,
  title text NOT NULL,
  type text NOT NULL DEFAULT 'Combo',
  description text NOT NULL DEFAULT '',
  original_price numeric(10,2) NOT NULL CHECK (original_price >= 0),
  offer_price numeric(10,2) NOT NULL CHECK (offer_price >= 0),
  valid_from date NOT NULL,
  valid_to date NOT NULL,
  image text NOT NULL DEFAULT '/img/biryani.jpg',
  approval_status text NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS vendor_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  owner_name text NOT NULL,
  mobile text NOT NULL,
  email text NOT NULL,
  stall_name text NOT NULL,
  category_id text NOT NULL REFERENCES categories(id),
  description text NOT NULL,
  requested_slot_number text,
  assigned_slot_id text REFERENCES map_slots(id) ON DELETE SET NULL,
  stall_id text REFERENCES stalls(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewer_notes text,
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS stall_managers (
  manager_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  stall_id text NOT NULL REFERENCES stalls(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (manager_id, stall_id)
);
CREATE TABLE IF NOT EXISTS festival_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  pinned boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  diet text NOT NULL DEFAULT 'any' CHECK (diet IN ('any', 'veg', 'nonveg')),
  default_budget numeric(10,2),
  favourite_categories text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS user_favourites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  stall_id text REFERENCES stalls(id) ON DELETE CASCADE,
  menu_item_id text REFERENCES menu_items(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (stall_id IS NOT NULL OR menu_item_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_fav_stall ON user_favourites(user_id, stall_id) WHERE stall_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_fav_dish ON user_favourites(user_id, menu_item_id) WHERE menu_item_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS saved_itineraries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'My COLOURS 2027 Plan',
  date date NOT NULL,
  arrive text NOT NULL,
  depart text NOT NULL,
  budget_per_person numeric(10,2),
  group_size int NOT NULL DEFAULT 1,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  source text NOT NULL DEFAULT 'agent' CHECK (source IN ('agent', 'draft', 'manual')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  agent_id text NOT NULL CHECK (agent_id IN ('chat', 'recommend', 'map', 'dayplan')),
  title text NOT NULL DEFAULT 'New conversation',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  stall_ids text[] NOT NULL DEFAULT '{}',
  dish_ids text[] NOT NULL DEFAULT '{}',
  provider_id text,
  model text,
  latency_ms int,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ai_provider_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id text NOT NULL,
  model text NOT NULL,
  capability text NOT NULL,
  status text NOT NULL CHECK (status IN ('success', 'error', 'rate_limited')),
  latency_ms int NOT NULL DEFAULT 0,
  tokens_in int NOT NULL DEFAULT 0,
  tokens_out int NOT NULL DEFAULT 0,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'app_users', 'profiles', 'events', 'festival_config', 'ground_map',
    'stalls', 'menu_items', 'offers', 'vendor_applications', 'saved_itineraries',
    'ai_conversations', 'user_preferences'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I', 'trg_' || table_name || '_updated_at', table_name);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
      'trg_' || table_name || '_updated_at', table_name
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION enforce_max_10_stalls_per_manager()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT count(*) FROM stall_managers WHERE manager_id = NEW.manager_id AND stall_id <> NEW.stall_id) >= 10 THEN
    RAISE EXCEPTION 'A manager cannot be assigned more than 10 stalls.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_enforce_max_10_stalls ON stall_managers;
CREATE TRIGGER trg_enforce_max_10_stalls
  BEFORE INSERT OR UPDATE ON stall_managers
  FOR EACH ROW EXECUTE FUNCTION enforce_max_10_stalls_per_manager();
