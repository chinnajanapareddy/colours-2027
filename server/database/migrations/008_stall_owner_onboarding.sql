-- Stall Owner Onboarding, Subscription Plans, Payments & Owner Accounts

CREATE TABLE IF NOT EXISTS subscription_plans (
  id text PRIMARY KEY,
  name text NOT NULL,
  tagline text NOT NULL,
  badge text,
  price_inr int NOT NULL CHECK (price_inr > 0),
  target_audience text NOT NULL,
  max_food_items int NOT NULL CHECK (max_food_items > 0),
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  unavailable_features jsonb NOT NULL DEFAULT '[]'::jsonb,
  entitlements jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_recommended boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO subscription_plans (
  id, name, tagline, badge, price_inr, target_audience, max_food_items,
  features, unavailable_features, entitlements, is_recommended, sort_order, is_active
) VALUES
(
  'starter',
  'Feature Starter',
  'GET LISTED',
  NULL,
  1499,
  'Small or first-time vendors with a short menu',
  3,
  '["Dedicated stall profile", "Website discovery and search visibility", "Up to 3 food items / images"]'::jsonb,
  '["3D festival map listing", "Manager Portal access", "Live menu, price and availability updates", "Promotional banners", "Offer display on website home screen", "Promotional visitor notifications", "AI-generated promotional video", "Official COLOURS ''27 Instagram Reel", "Classroom TV advertisements", "Wider university/polytechnic outreach", "Priority / featured stall placement"]'::jsonb,
  '{"map_3d": false, "manager_portal": false, "live_updates": false, "promo_banners_limit": 0, "homepage_offers": false, "visitor_notifications": false, "ai_promo_video": false, "official_reel": false, "classroom_tv": false, "outreach": false, "priority_placement": false}'::jsonb,
  false,
  1,
  true
),
(
  'growth',
  'Growth',
  'GET NOTICED',
  'MOST POPULAR',
  2999,
  'Stalls that want to actively attract festival visitors',
  10,
  '["Dedicated stall profile", "Up to 10 food items / images", "Website discovery and search visibility", "3D festival map listing", "Manager Portal access", "Live menu, price and availability updates", "Up to 2 promotional banners", "Offer display on website home screen", "Promotional visitor notifications", "AI-generated promotional video"]'::jsonb,
  '["Official COLOURS ''27 Instagram Reel", "Classroom TV advertisements", "Wider university/polytechnic outreach", "Priority / featured stall placement"]'::jsonb,
  '{"map_3d": true, "manager_portal": true, "live_updates": true, "promo_banners_limit": 2, "homepage_offers": true, "visitor_notifications": true, "ai_promo_video": true, "official_reel": false, "classroom_tv": false, "outreach": false, "priority_placement": false}'::jsonb,
  true,
  2,
  true
),
(
  'premium',
  'Premium',
  'GET FEATURED',
  'MAXIMUM REACH',
  4999,
  'Brands and vendors seeking the strongest digital visibility',
  20,
  '["Dedicated stall profile", "Up to 20 food items / images", "Website discovery and search visibility", "3D festival map listing", "Manager Portal access", "Live menu, price and availability updates", "Multiple promotional banners", "Offer display on website home screen", "Promotional visitor notifications", "AI-generated promotional video", "Official COLOURS ''27 Instagram Reel", "Classroom TV advertisements", "Wider university/polytechnic outreach", "Priority / featured stall placement"]'::jsonb,
  '[]'::jsonb,
  '{"map_3d": true, "manager_portal": true, "live_updates": true, "promo_banners_limit": 10, "homepage_offers": true, "visitor_notifications": true, "ai_promo_video": true, "official_reel": true, "classroom_tv": true, "outreach": true, "priority_placement": true}'::jsonb,
  false,
  3,
  true
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  badge = EXCLUDED.badge,
  price_inr = EXCLUDED.price_inr,
  target_audience = EXCLUDED.target_audience,
  max_food_items = EXCLUDED.max_food_items,
  features = EXCLUDED.features,
  unavailable_features = EXCLUDED.unavailable_features,
  entitlements = EXCLUDED.entitlements,
  is_recommended = EXCLUDED.is_recommended,
  sort_order = EXCLUDED.sort_order,
  is_active = EXCLUDED.is_active,
  updated_at = now();

CREATE TABLE IF NOT EXISTS subscription_payment_settings (
  id text PRIMARY KEY DEFAULT 'default',
  upi_id text NOT NULL DEFAULT 'colours2027@upi',
  upi_name text NOT NULL DEFAULT 'COLOURS 2027 Aditya University',
  qr_image_url text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT 'Pay the exact subscription amount using any UPI app, upload a clear screenshot of the payment confirmation, and enter your UTR / transaction reference number.',
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO subscription_payment_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS stall_owner_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_code text NOT NULL UNIQUE,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  owner_name text NOT NULL,
  owner_email text NOT NULL,
  owner_mobile text NOT NULL,
  business_name text NOT NULL,
  stall_id text NOT NULL REFERENCES stalls(id) ON DELETE RESTRICT,
  stall_number text NOT NULL,
  stall_name text NOT NULL,
  category_id text NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  expected_menu_size int NOT NULL DEFAULT 1 CHECK (expected_menu_size >= 1 AND expected_menu_size <= 50),
  draft_menu_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  plan_id text NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
  quoted_amount_inr int NOT NULL CHECK (quoted_amount_inr > 0),
  status text NOT NULL DEFAULT 'submitted' CHECK (
    status IN (
      'submitted',
      'payment_pending',
      'under_review',
      'payment_approved',
      'manager_assignment_pending',
      'approved_activated',
      'rejected',
      'resubmission_required'
    )
  ),
  assigned_manager_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  rejection_reason text,
  resubmission_notes text,
  manager_remarks text,
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_stall_owner_app_per_stall
  ON stall_owner_applications (stall_id)
  WHERE status <> 'rejected';

CREATE INDEX IF NOT EXISTS idx_stall_owner_applications_status
  ON stall_owner_applications (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stall_owner_applications_manager
  ON stall_owner_applications (assigned_manager_id, status);

CREATE TABLE IF NOT EXISTS subscription_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES stall_owner_applications(id) ON DELETE CASCADE,
  plan_id text NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
  amount_inr int NOT NULL CHECK (amount_inr > 0),
  utr_number text NOT NULL,
  screenshot_path text NOT NULL,
  screenshot_mime text NOT NULL,
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'verified', 'rejected')),
  verified_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_subscription_utr
  ON subscription_payments (upper(utr_number))
  WHERE payment_status <> 'rejected';

CREATE INDEX IF NOT EXISTS idx_subscription_payments_app
  ON subscription_payments (application_id, created_at DESC);

CREATE TABLE IF NOT EXISTS stall_owner_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  application_id uuid NOT NULL UNIQUE REFERENCES stall_owner_applications(id) ON DELETE RESTRICT,
  stall_id text NOT NULL UNIQUE REFERENCES stalls(id) ON DELETE RESTRICT,
  plan_id text NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
  assigned_manager_id uuid NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  account_status text NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  expires_at timestamptz NOT NULL,
  activated_at timestamptz NOT NULL DEFAULT now(),
  activated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stall_owner_accounts_user
  ON stall_owner_accounts (user_id, account_status);

CREATE TABLE IF NOT EXISTS application_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES stall_owner_applications(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL DEFAULT 'system',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_application_status_history_app
  ON application_status_history (application_id, created_at ASC);
